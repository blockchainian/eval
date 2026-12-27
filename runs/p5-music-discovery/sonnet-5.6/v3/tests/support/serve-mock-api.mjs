// Serves the mock API on an OS-assigned port and prints its URL.
import { pathToFileURL } from 'node:url';

const { createMockApiServer } = await import(pathToFileURL(process.argv[2]).href);
const server = createMockApiServer();

server.listen(0, '127.0.0.1', () => {
  console.log(`http://127.0.0.1:${server.address().port}`);
});
