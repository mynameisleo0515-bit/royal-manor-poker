import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { Agent } from "node:http";
import { connect, type TcpNetConnectOpts, type Socket } from "node:net";

// During a preview restart, wait for the local listener before sending any
// request bytes. Never replay an action once a connection has been made.
const previewAgent = new Agent({ keepAlive: false });
previewAgent.createConnection = (options: TcpNetConnectOpts, done: (error: Error | null, socket?: Socket) => void) => {
  const deadline = Date.now() + 7000;
  function attempt() {
    const socket = connect({ host: options.host, port: Number(options.port) });
    function failed(error: NodeJS.ErrnoException) {
      if (error.code === 'ECONNREFUSED' && Date.now() < deadline) {
        setTimeout(attempt, 150);
      } else done(error);
    }
    socket.once('error', failed);
    socket.once('connect', () => {
      socket.off('error', failed);
      done(null, socket);
    });
  }
  attempt();
  return undefined;
};

// 미리보기는 샌드박스 밖에서 열린다: 0.0.0.0 에 붙고 모든 호스트를 받는다.
// /api 는 같은 샌드박스의 wrangler dev(8787)로 넘긴다. 배포 뒤에는 같은 Worker 가 받는다.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Prepare the invitation QR module before the first Home update.
  optimizeDeps: { include: ["qrcode.react"] },
  server: { host: "0.0.0.0", port: 5173, allowedHosts: true, proxy: { "/api": {target:"http://127.0.0.1:8787",agent:previewAgent} } },
});
