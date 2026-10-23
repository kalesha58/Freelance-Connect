import HapticFeedback from "react-native-haptic-feedback";

const options = { enableVibrateFallback: false, ignoreAndroidSystemSettings: false };

/** Light tick for selection changes: tabs, chips, toggles. */
export const hapticSelection = () => HapticFeedback.trigger("selection", options);

/** Soft bump for primary taps: buttons, like, follow. */
export const hapticLight = () => HapticFeedback.trigger("impactLight", options);

/** Confirmation after something succeeds, e.g. a post is shared. */
export const hapticSuccess = () => HapticFeedback.trigger("notificationSuccess", options);
