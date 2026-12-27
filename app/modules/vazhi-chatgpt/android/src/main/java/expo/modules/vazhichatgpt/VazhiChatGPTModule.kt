package expo.modules.vazhichatgpt

import android.net.Uri
import android.os.SystemClock
import android.util.Base64
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.math.BigInteger
import java.net.InetAddress
import java.net.ServerSocket
import java.net.SocketTimeoutException
import java.security.KeyFactory
import java.security.Signature
import java.security.spec.RSAPublicKeySpec

class VazhiChatGPTModule : Module() {
  @Volatile private var listener: ServerSocket? = null

  override fun definition() = ModuleDefinition {
    Name("VazhiChatGPT")

    AsyncFunction("startCallback") {
      check(listener == null)
      val socket = ServerSocket(0, 4, InetAddress.getByName("127.0.0.1"))
      listener = socket
      socket.localPort
    }

    AsyncFunction("readCallback") Coroutine { state: String ->
      val socket = listener ?: throw CodedException("CHATGPT_CALLBACK_UNAVAILABLE", "Callback unavailable", null)
      withContext(Dispatchers.IO) { receiveCallback(socket, state) }
    }

    AsyncFunction("closeCallback") { closeCallback() }
    OnDestroy { closeCallback() }

    AsyncFunction("verifyIdentitySignature") { token: String, jwks: String ->
      verifyIdentitySignature(token, jwks)
    }
  }

  private fun closeCallback() {
    listener?.close()
    listener = null
  }

  private fun receiveCallback(server: ServerSocket, state: String): String {
    val deadline = SystemClock.elapsedRealtime() + 600_000
    while (SystemClock.elapsedRealtime() < deadline) {
      server.soTimeout = (deadline - SystemClock.elapsedRealtime()).coerceAtLeast(1).toInt()
      val socket = try {
        server.accept()
      } catch (_: SocketTimeoutException) {
        break
      }
      socket.use { connection ->
        connection.soTimeout = 2_000
        val callback = try {
          readRequest(connection.getInputStream().bufferedReader(), state)
        } catch (_: SocketTimeoutException) {
          null
        } catch (_: java.io.IOException) {
          null
        }
        val status = if (callback == null) "400 Bad Request" else "200 OK"
        val message = if (callback == null) "This request does not match the VAZHI sign-in."
          else "VAZHI received the sign-in response. Return to the app to continue."
        try {
          connection.getOutputStream().write(
            ("HTTP/1.1 $status\r\nContent-Type: text/plain; charset=utf-8\r\n" +
              "Cache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\n" +
              "Content-Length: ${message.length}\r\n\r\n$message").toByteArray(Charsets.US_ASCII)
          )
        } catch (_: java.io.IOException) {
          // The browser may navigate away even after delivering a valid response.
        }
        if (callback != null) return callback
      }
    }
    throw CodedException("CHATGPT_CALLBACK_TIMEOUT", "Sign-in timed out", null)
  }

  private fun readRequest(input: BufferedReader, state: String): String? {
    val deadline = SystemClock.elapsedRealtime() + 2_000
    val request = readLine(input, 8_192, deadline)?.split(' ') ?: return null
    if (request.size != 3 || request[0] != "GET" || !request[1].startsWith("/auth/callback?")) return null
    var remaining = 16_384
    while (remaining > 0) {
      val header = readLine(input, remaining, deadline) ?: return null
      if (header.isEmpty()) break
      remaining -= header.length + 2
    }
    if (remaining <= 0) return null
    val uri = Uri.parse("http://127.0.0.1${request[1]}")
    if (uri.fragment != null || uri.getQueryParameters("state") != listOf(state)) return null
    return uri.encodedQuery
  }

  private fun readLine(input: BufferedReader, limit: Int, deadline: Long): String? {
    val line = StringBuilder()
    while (line.length < limit && SystemClock.elapsedRealtime() < deadline) {
      val character = input.read()
      if (character == -1) return null
      if (character == '\n'.code) return line.toString().removeSuffix("\r")
      line.append(character.toChar())
    }
    return null
  }

  private fun decode(value: String): ByteArray {
    require(value.matches(Regex("[A-Za-z0-9_-]+")))
    return Base64.decode(value, Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)
  }

  private fun verifyIdentitySignature(token: String, jwks: String): String {
    try {
      require(token.length <= 65_536)
      val parts = token.split('.')
      require(parts.size == 3)
      val (header, claims, signature) = parts
      val metadata = JSONObject(String(decode(header), Charsets.UTF_8))
      val keyId = metadata.getString("kid")
      require(metadata.getString("alg") == "RS256" && keyId.isNotBlank())
      val keys = JSONObject(jwks).getJSONArray("keys")
      val matching = (0 until keys.length()).map(keys::getJSONObject).filter {
        it.optString("kid") == keyId && it.optString("kty") == "RSA" &&
          it.optString("alg", "RS256") == "RS256" && it.optString("use", "sig") == "sig"
      }
      val key = matching.single()
      val modulus = BigInteger(1, decode(key.getString("n")))
      require(modulus.bitLength() >= 2048)
      val exponent = BigInteger(1, decode(key.getString("e")))
      val publicKey = KeyFactory.getInstance("RSA").generatePublic(RSAPublicKeySpec(modulus, exponent))
      val verifier = Signature.getInstance("SHA256withRSA")
      verifier.initVerify(publicKey)
      verifier.update("$header.$claims".toByteArray(Charsets.US_ASCII))
      require(verifier.verify(decode(signature)))
      return String(decode(claims), Charsets.UTF_8)
    } catch (_: Exception) {
      throw CodedException("CHATGPT_INVALID_ID_TOKEN", "Identity signature was not verified", null)
    }
  }
}
