// js/components/PhoneFrame.js — phone shell chrome

const PhoneFrame = {
  view(vnode) {
    const now = new Date();
    const hours = now.getHours().toString().padStart(2, '0');
    const mins = now.getMinutes().toString().padStart(2, '0');
    const time = hours + ':' + mins;

    return m('.phone-shell', [
      // Status bar
      m('.status-bar', [
        m('span', time),
        m('span', { style: { display:'flex', gap:'4px' } }, [
          '\u25A0\u25A0\u25A0\u25A0', // signal bars
          ' Wi-Fi ',
          '\u25A3' // battery
        ])
      ]),

      // App content area
      m('.app-viewport', vnode.children),

      // Home indicator
      m('.home-indicator'),
    ]);
  }
};

window.PhoneFrame = PhoneFrame;
