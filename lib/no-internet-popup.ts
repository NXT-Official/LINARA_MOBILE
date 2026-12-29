import { Alert } from "react-native";

import { DEBUG_LOGS } from "./env";
import { tr } from "./i18n/instance";
import type { LoginErrorCode } from "./login-failure";

let showing = false;

/** "Please connect to the internet", one at a time. Development builds add the code. */
export function showNoInternet(code: LoginErrorCode): void {
  if (showing) return;
  showing = true;
  const closed = () => {
    showing = false;
  };
  Alert.alert(
    tr("noInternet.title"),
    DEBUG_LOGS ? `${tr("noInternet.body")}\n\n${code}` : tr("noInternet.body"),
    [{ text: tr("noInternet.ok"), onPress: closed }],
    { cancelable: true, onDismiss: closed },
  );
}
