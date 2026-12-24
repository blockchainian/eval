import { createMockApiServer } from '../mock-api/server.ts';

const server = createMockApiServer();
server.listen(0, '127.0.0.1', () => {
  process.send(`http://127.0.0.1:${server.address().port}`);
});
process.on('disconnect', () => {
  server.close();
  server.closeAllConnections();
});
