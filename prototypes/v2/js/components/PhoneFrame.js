var PhoneFrame = {
  view: function(vnode) {
    var now = new Date();
    var hours = now.getHours().toString().padStart(2, '0');
    var mins = now.getMinutes().toString().padStart(2, '0');
    return m('.phone-shell', [
      m('.status-bar', [
        m('span', hours + ':' + mins),
        m('span', '')
      ]),
      m('.app-viewport', vnode.children),
      m('.home-indicator')
    ]);
  }
};
