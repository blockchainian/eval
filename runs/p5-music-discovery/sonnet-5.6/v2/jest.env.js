const ReactNativeEnvironment = require('jest-expo/src/preset/nativeEnvironment.js');

const hostFetch = globalThis.fetch;
const hostHeaders = globalThis.Headers;
const hostRequest = globalThis.Request;
const hostResponse = globalThis.Response;

class RealFetchReactNativeEnvironment extends ReactNativeEnvironment {
  async setup() {
    await super.setup();
    this.global.__NODE_FETCH__ = {
      fetch: hostFetch,
      Headers: hostHeaders,
      Request: hostRequest,
      Response: hostResponse,
    };
  }
}

module.exports = RealFetchReactNativeEnvironment;
