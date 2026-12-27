import type { Locale } from './src/contracts/guidance';
import { W1_PROFILE } from './src/device/w1Profile';
import { VazhiApp } from './src/session/VazhiApp';
import { AccessView, GOAL_TEXT, GuideView, getMessage } from './src/views';

export { VazhiApp };

const locale: Locale = 'ml-IN';
const referenceImage: number = require('./assets/w1-reference.jpg');
const message = (key: string) => getMessage(locale, key);

export default function App() {
  return (
    <VazhiApp
      GuideView={GuideView}
      AccessView={AccessView}
      profile={W1_PROFILE}
      referenceImage={referenceImage}
      locale={locale}
      goalText={GOAL_TEXT[locale]}
      message={message}
      enableFamilySharing={process.env.EXPO_PUBLIC_VAZHI_FAMILY_ENABLED === 'true'}
    />
  );
}
