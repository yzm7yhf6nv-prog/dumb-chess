const STORAGE_WS_KEY = 'chess3d_ws_url';
const DEFAULT_WS = localStorage.getItem(STORAGE_WS_KEY) || '';

export function createNetClient(onEvent) {
  let ws = null;
  let roomId = null;
  let role = null; // 'white' | 'black' | 'spectator'
  let reconnectTimer = null;
  let closedByUser = true;
  let currentWsUrl = DEFAULT_WS;

  function getRoomFromUrlOrTg() {
    try {
      const param = window.Telegram?.WebApp?.initDataUnsafe?.start_param;
      if (param && /^room_[a-zA-Z0-9_-]{3,32}$/.test(param)) return param;
    } catch (_) {}
    const q = new URLSearchParams(location.search).get('room');
    if (q && /^room_[a-zA-Z0-9_-]{3,32}$/.test(q)) return q;
    return null;
  }

  function makeRoomId() {
    return 'room_' + Math.random().toString(36).slice(2, 8);
  }

  function buildInviteLink(botUsername = '') {
    const rid = roomId || makeRoomId();
    if (botUsername) {
      return `https://t.me/${botUsername}?startapp=${encodeURIComponent(rid)}`;
    }
    const u = new URL(location.href);
    u.searchParams.set('room', rid);
    return u.toString();
  }

  function connect(targetRoom, wsUrl) {
    currentWsUrl = (wsUrl || currentWsUrl || '').trim();
    if (!currentWsUrl) {
      onEvent?.({ type: 'status', text: 'Укажи wss:// адрес сервера комнат' });
      return;
    }
    localStorage.setItem(STORAGE_WS_KEY, currentWsUrl);
    closedByUser = false;
    roomId = (targetRoom || getRoomFromUrlOrTg() || makeRoomId()).trim();
    clearTimeout(reconnectTimer);
    if (ws) { try { ws.close(); } catch (_) {} }

    const tgUser = window.Telegram?.WebApp?.initDataUnsafe?.user || null;
    ws = new WebSocket(`${currentWsUrl}?room=${encodeURIComponent(roomId)}`);

    ws.onopen = () => {
      ws.send(JSON.stringify({
        type: 'join',
        roomId,
        user: tgUser ? { id: tgUser.id, name: tgUser.first_name || 'Игрок' } : { name: 'Игрок' }
      }));
    };
    ws.onmessage = (ev) => {
      let msg = null;
      try { msg = JSON.parse(ev.data); } catch (_) { return; }
      if (msg.type === 'joined') role = msg.role;
      onEvent?.(msg);
    };
    ws.onclose = () => {
      onEvent?.({ type: 'status', text: closedByUser ? 'Отключено' : 'Связь оборвалась, переподключаем...' });
      if (!closedByUser) reconnectTimer = setTimeout(() => connect(roomId, currentWsUrl), 1500);
    };
    ws.onerror = () => {
      onEvent?.({ type: 'status', text: 'Ошибка подключения к WS' });
    };
  }

  function sendMove(payload) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify({ type: 'move', roomId, role, payload }));
    return true;
  }

  function disconnect() {
    closedByUser = true;
    clearTimeout(reconnectTimer);
    if (ws) { try { ws.close(); } catch (_) {} }
  }

  return {
    connect,
    disconnect,
    sendMove,
    buildInviteLink,
    getRoomId: () => roomId,
    getRole: () => role,
    getWsUrl: () => currentWsUrl,
    isConnected: () => Boolean(ws && ws.readyState === WebSocket.OPEN)
  };
}
