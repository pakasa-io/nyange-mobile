// js/app.js — Nyange v3 root app mount

const App = {
  view(vnode) {
    const current = Router.current();
    if (!current) {
      // No route — redirect to auth if no grants, otherwise home
      if (Store.session.grants.length === 0) {
        return m(PhoneEntry);
      }
      return m(HomeDashboard);
    }

    const Component = current.component;
    const params = current.params;

    // Render current screen with a transition wrapper
    return m('.screen-container.screen-enter', { key: current.id },
      m(Component, params)
    );
  }
};

// Initialize: mount when DOM is ready
document.addEventListener('DOMContentLoaded', function() {
  // Start on home if grants exist, otherwise auth
  if (Store.session.grants.length > 0) {
    Router.stack = [{ id: 'home', params: {}, component: HomeDashboard }];
  } else {
    Router.stack = [{ id: 'auth-phone', params: {}, component: PhoneEntry }];
  }

  // Mount app
  const rootEl = document.getElementById('app-root');
  m.mount(rootEl, {
    view() {
      return m(PhoneFrame, [
        m(App),
        // Bottom nav only shows when we have an active tab
        Router.activeTab || Router.canGoBack() ? m(BottomNav) : null,
      ]);
    }
  });

  // Mount dev panel outside phone frame
  const devEl = document.getElementById('dev-root');
  m.mount(devEl, DevPanel);
});
