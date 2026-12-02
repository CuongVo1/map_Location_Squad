(() => {
  const $ = (id) => document.getElementById(id),
    invoke = window.__TAURI__.core.invoke;
  const SQUAD_URL = "wss://scum-squad.scum-squad-hotroniube.workers.dev/ws";
  const GAME_SERVER = "119.59.118.193:50003";
  let ws = null,
    config = null,
    retry = null,
    latest = null,
    lastSent = 0,
    lastKey = "",
    members = new Map(),
    joined = false;
  const status = (t) => ($("sqStatus").textContent = t);
  const publish = () => {
    const list = [...members.values()];
    $("sqMembers").textContent =
      list.map((p) => p.name).join(" · ") || "Chưa có đồng đội đang chia sẻ";
    invoke("ws_broadcast_msg", {
      message: JSON.stringify(["squad-members", list]),
    }).catch(() => {});
  };
  function stop() {
    config = null;
    joined = false;
    clearTimeout(retry);
    if (ws) {
      const old = ws;
      ws = null;
      old.close();
    }
    members.clear();
    publish();
    status("Offline");
  }
  function connect() {
    if (!config) return;
    const socket = new WebSocket(config.url);
    ws = socket;
    status("Đang kết nối…");
    socket.onopen = () => {
      if (ws !== socket || !config) {
        socket.close();
        return;
      }
      socket.send(
        JSON.stringify({
          type: "join",
          name: config.name,
          server: config.server,
          token: config.token,
        }),
      );
    };
    socket.onmessage = (e) => {
      if (ws !== socket) return;
      let m;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (m.type === "joined") {
        joined = true;
        status("Online · đang chia sẻ khi có tọa độ mới");
        lastKey = "";
      } else if (m.type === "pos") {
        members.set(m.id, { ...m, received: Date.now() });
        publish();
      } else if (m.type === "leave") {
        members.delete(m.id);
        publish();
      }
    };
    socket.onclose = (e) => {
      if (ws !== socket) return;
      joined = false;
      members.clear();
      publish();
      status("Mất kết nối: " + e.code);
      if ([1008, 4001].includes(e.code)) {
        config = null;
        return;
      }
      if (config) retry = setTimeout(connect, 2000);
    };
    socket.onerror = () => socket.close();
  }
  $("sqConnect").onclick = () => {
    stop();
    try {
      const name = $("sqName").value.trim(), token = $("sqToken").value.trim();
      if (!name || !token) throw Error();
      config = { url: SQUAD_URL, name, server: GAME_SERVER, token };
      localStorage.setItem("sqName", name);
      $("sqToken").value = "";
      connect();
    } catch {
      status("Nhập nickname và mã thành viên");
    }
  };
  $("sqDisconnect").onclick = stop;
  $("sqName").value = localStorage.getItem("sqName") || "";
  window.__TAURI__.event.listen("coord-update", (e) => {
    latest = { ...e.payload, received: Date.now() };
  });
  setInterval(() => {
    if (
      !joined ||
      ws?.readyState !== 1 ||
      !latest ||
      Date.now() - latest.received > 1000 ||
      ws.bufferedAmount > 8192
    )
      return;
    const { x, y, z, yaw } = latest;
    const key = [x, y, z, yaw].join(",");
    if (key === lastKey && Date.now() - lastSent < 1000) return;
    ws.send(JSON.stringify({ type: "pos", x, y, z, yaw }));
    lastKey = key;
    lastSent = Date.now();
  }, 250);
  setInterval(() => {
    let changed = false;
    for (const [id, p] of members)
      if (Date.now() - p.received > 3500) {
        members.delete(id);
        changed = true;
      }
    if (changed) publish();
    else if (members.size) publish();
  }, 1000);
  const capture = $("captureKey");
  if (capture) {
    invoke("get_capture_key").then(k => capture.value = k).catch(() => {});
    capture.onchange = async () => {
      try { await invoke("set_capture_key", {key: capture.value}); $("captureKeyStatus").textContent = "Đã lưu. Phải khớp phím trong SCUM."; }
      catch(e) { $("captureKeyStatus").textContent = String(e); capture.value = await invoke("get_capture_key"); }
    };
  }
  window.addEventListener("beforeunload", stop);
})();
