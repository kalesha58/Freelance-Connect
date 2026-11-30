/// <reference lib="dom" />
/** Web shim — full reload via browser. */
const RNRestart = {
    Restart() {
        if (typeof window !== 'undefined') {
            window.location.reload();
        }
    },
};

export default RNRestart;
