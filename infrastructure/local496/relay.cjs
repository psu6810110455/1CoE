const net = globalThis.process.getBuiltinModule('node:net');
net
  .createServer((client) => {
    const upstream = net.connect(8080, 'arena');
    client.on('error', () => upstream.destroy());
    upstream.on('error', () => client.destroy());
    client.on('close', () => upstream.destroy());
    upstream.on('close', () => client.destroy());
    client.pipe(upstream).pipe(client);
  })
  .listen(9080);
