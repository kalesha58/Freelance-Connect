/**
 * Web stub — FCM is not available in browsers via @react-native-firebase/messaging.
 */

const AuthorizationStatus = {
    NOT_DETERMINED: -1,
    DENIED: 0,
    AUTHORIZED: 1,
    PROVISIONAL: 2,
};

function messaging() {
    return {
        requestPermission: async () => AuthorizationStatus.DENIED,
        getToken: async () => null,
        onTokenRefresh: (_callback: (token: string) => void) => () => {},
    };
}

messaging.AuthorizationStatus = AuthorizationStatus;

export default messaging;
