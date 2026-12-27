const ReactNativeEnvironment = require('jest-expo/src/preset/nativeEnvironment.js');
const { once } = require('node:events');
const { createMockApiServer } = require('./mock-api/server.ts');

const hostFetch = globalThis.fetch;
const hostHeaders = globalThis.Headers;
const hostRequest = globalThis.Request;
const hostResponse = globalThis.Response;

class RealFetchReactNativeEnvironment extends ReactNativeEnvironment {
  async setup() {
    await super.setup();
    this.apiServer = createMockApiServer();
    this.apiServer.listen(0, '127.0.0.1');
    await once(this.apiServer, 'listening');
    this.global.process.env.EXPO_PUBLIC_API_URL = `http://127.0.0.1:${this.apiServer.address().port}`;

    this.global.__NODE_FETCH__ = {
      fetch: hostFetch,
      Headers: hostHeaders,
      Request: hostRequest,
      Response: hostResponse,
    };
  }

  async teardown() {
    await new Promise((resolve) => this.apiServer.close(resolve));
    await super.teardown();
  }
}

module.exports = RealFetchReactNativeEnvironment;
