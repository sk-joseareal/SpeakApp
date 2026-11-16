import { getAppLocale, hasLoginTabsLock, onboardingDone } from '../state.js';
import { isAppTitlebarEnabled } from '../components/app-header.js';
import { getTabsCopy, normalizeLocale as normalizeCopyLocale } from '../content/copy.js';

class TabsPage extends HTMLElement {
  connectedCallback() {
    this.classList.add('ion-page');
    this.classList.add('tabs-page-hydrating');

    const TAB_STORAGE_KEY = 'appv5:active-tab';
    const REFERENCE_TAB_ENABLED_KEY = 'appv5:reference-tab-enabled';
    const TAB_VISIBILITY_KEYS = {
      home: 'appv5:tab-training-enabled',
      freeride: 'appv5:tab-lab-enabled',
      reference: REFERENCE_TAB_ENABLED_KEY,
      chat: 'appv5:tab-chat-enabled',
      tu: 'appv5:tab-you-enabled'
    };
    const TAB_DEFAULT_VISIBILITY = {
      home: true,
      freeride: true,
      reference: false,
      chat: false,
      tu: true
    };
    const TAB_ORDER = ['home', 'freeride', 'reference', 'chat', 'tu'];
    const COMMUNITY_CHAT_UNREAD_STORAGE_PREFIX = 'appv5:chat-community-unread:';

    const normalizeTab = (tab) => String(tab || '').trim().toLowerCase();
    const normalizeTabVisibilityEnabled = (tab, value) => {
      if (typeof value === 'boolean') return value;
      const normalized = String(value || '')
        .trim()
        .toLowerCase();
      if (!normalized) return Boolean(TAB_DEFAULT_VISIBILITY[tab]);
      return !['0', 'false', 'off', 'no'].includes(normalized);
    };
    const getStoredTabVisibilityOverride = (tab) => {
      if (!TAB_VISIBILITY_KEYS[tab]) return false;
      const runtimeMap = window.r34lp0w3r && window.r34lp0w3r.tabVisibility;
      if (runtimeMap && Object.prototype.hasOwnProperty.call(runtimeMap, tab)) {
        return normalizeTabVisibilityEnabled(tab, runtimeMap[tab]);
      }
      if (
        tab === 'reference' &&
        window.r34lp0w3r &&
        Object.prototype.hasOwnProperty.call(window.r34lp0w3r, 'referenceTabEnabled')
      ) {
        return normalizeTabVisibilityEnabled(tab, window.r34lp0w3r.referenceTabEnabled);
      }
      try {
        const raw = localStorage.getItem(TAB_VISIBILITY_KEYS[tab]);
        if (raw === null || raw === undefined || raw === '') return null;
        return normalizeTabVisibilityEnabled(tab, raw);
      } catch (err) {
        return null;
      }
    };
    const getStoredTabVisibility = (tab) => {
      const override = getStoredTabVisibilityOverride(tab);
      if (override === null) return Boolean(TAB_DEFAULT_VISIBILITY[tab]);
      return override;
    };
    const getAllowedTabs = () => {
      const enabledTabs = TAB_ORDER.filter((tab) => getStoredTabVisibility(tab));
      return enabledTabs.length ? enabledTabs : ['home'];
    };
    const isAllowedTab = (tab) => getAllowedTabs().includes(tab);
    const isPremiumUser = () => {
      try {
        if (window.user && typeof window.user === 'object' && window.user.premium === true) {
          return true;
        }
        const raw = localStorage.getItem('appv5:user');
        if (!raw) return false;
        const parsed = JSON.parse(raw);
        return Boolean(parsed && typeof parsed === 'object' && parsed.premium === true);
      } catch (_err) {
        return false;
      }
    };
    const isPremiumLockedTab = (tab) =>
      ['reference', 'chat'].includes(tab) && isLoggedIn() && !isPremiumUser() && !isAllowedTab(tab);
    const getLoginTargetTab = () => {
      if (isAllowedTab('tu')) return 'tu';
      const allowedTabs = getAllowedTabs();
      return allowedTabs.length ? allowedTabs[0] : 'home';
    };
    const resolveUiLocale = (preferredLocale = '') => {
      const fromPreferred = normalizeCopyLocale(preferredLocale);
      if (fromPreferred) return fromPreferred;
      const fromState = normalizeCopyLocale(getAppLocale());
      if (fromState) return fromState;
      return normalizeCopyLocale(window.varGlobal?.locale) || 'en';
    };
    const readTabsCopy = (preferredLocale = '') => getTabsCopy(resolveUiLocale(preferredLocale));
    const tabsCopy = readTabsCopy();
    const initialUser = window.user;
    const initialLoggedIn = Boolean(initialUser && initialUser.id !== undefined && initialUser.id !== null);
    const initialLocked = hasLoginTabsLock() && !initialLoggedIn;
    const initialSelectedTab = (initialLocked || !onboardingDone()) ? 'tu' : 'home';
    const initialHideTabBar = initialLocked;
    let tabsHydrationComplete = false;
    const finishTabsHydration = () => {
      if (tabsHydrationComplete) return;
      tabsHydrationComplete = true;
      this.classList.remove('tabs-page-hydrating');
      this.removeAttribute('aria-busy');
    };

    this.innerHTML = `
      <ion-tabs no-router selected-tab="${initialSelectedTab}">
        <ion-tab tab="home">
          <page-home></page-home>
        </ion-tab>
        <ion-tab tab="freeride">
          <page-free-ride></page-free-ride>
        </ion-tab>
        <ion-tab tab="reference">
          <page-reference></page-reference>
        </ion-tab>
        <ion-tab tab="chat">
          <page-chat></page-chat>
        </ion-tab>
        <ion-tab tab="tu">
          <page-profile></page-profile>
        </ion-tab>
        <ion-tab-bar slot="bottom" class="app-tab-bar"${initialHideTabBar ? ' hidden' : ''}>
          <ion-tab-button tab="home">
            <ion-icon name="barbell-outline"></ion-icon>
            <ion-label data-tab-label="home">${tabsCopy.training}</ion-label>
          </ion-tab-button>
          <ion-tab-button tab="freeride">
            <ion-icon name="flask-outline"></ion-icon>
            <ion-label data-tab-label="freeride">${tabsCopy.lab}</ion-label>
          </ion-tab-button>
          <ion-tab-button tab="reference">
            <ion-icon name="book-outline"></ion-icon>
            <ion-label data-tab-label="reference">${tabsCopy.reference}</ion-label>
            <span class="app-tab-premium-crown" aria-hidden="true" hidden><img src="assets/icons/premium-crown.png" alt=""></span>
          </ion-tab-button>
          <ion-tab-button tab="chat" class="app-tab-button-chat">
            <ion-icon name="chatbubbles-outline"></ion-icon>
            <ion-label data-tab-label="chat">${tabsCopy.chat}</ion-label>
            <span class="app-tab-premium-crown" aria-hidden="true" hidden><img src="assets/icons/premium-crown.png" alt=""></span>
          </ion-tab-button>
          <ion-tab-button tab="tu">
            <ion-icon name="person-circle-outline"></ion-icon>
            <ion-label data-tab-label="tu">${tabsCopy.you}</ion-label>
          </ion-tab-button>
        </ion-tab-bar>
      </ion-tabs>
    `;

    const tabsEl = this.querySelector('ion-tabs');
    const tabBarEl = this.querySelector('ion-tab-bar');
    let hideProfileAuthTabBar = initialHideTabBar;
    const getCurrentSelectedTab = () => {
      const selectedFromProp =
        tabsEl && typeof tabsEl.selectedTab === 'string' ? normalizeTab(tabsEl.selectedTab) : '';
      const selectedFromAttr = normalizeTab(tabsEl?.getAttribute('selected-tab') || '');
      return selectedFromProp || selectedFromAttr || '';
    };
    const applyTabLabels = (preferredLocale = '') => {
      const copy = readTabsCopy(preferredLocale);
      const labelsByTab = {
        home: copy.training,
        freeride: copy.lab,
        reference: copy.reference,
        chat: copy.chat,
        tu: copy.you
      };
      Object.entries(labelsByTab).forEach(([tab, label]) => {
        const nextLabel = String(label || '').trim();
        const labelEl = this.querySelector(`[data-tab-label="${tab}"]`);
        const buttonEl = this.querySelector(`ion-tab-button[tab="${tab}"]`);
        if (labelEl) labelEl.textContent = nextLabel;
        if (buttonEl) {
          buttonEl.setAttribute('aria-label', nextLabel);
          buttonEl.setAttribute('title', nextLabel);
        }
      });
    };

    let forcingTab = false;
    let pendingTabNavigation = false;
    let wasLoggedIn = false;

    const getCurrentUserId = () => {
      const user = window.user;
      return user && user.id !== undefined && user.id !== null ? String(user.id) : '';
    };

    const readChatUnreadState = () => {
      const currentUserId = getCurrentUserId();
      if (!currentUserId) return { count: 0, showTabDot: false };
      try {
        const raw = localStorage.getItem(`${COMMUNITY_CHAT_UNREAD_STORAGE_PREFIX}${currentUserId}`);
        if (!raw) return { count: 0, showTabDot: false };
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            count: Math.max(0, Math.round(Number(parsed.count) || 0)),
            showTabDot: parsed.showTabDot === true
          };
        }
        return {
          count: Math.max(0, Math.round(Number(raw) || 0)),
          showTabDot: Math.max(0, Math.round(Number(raw) || 0)) > 0
        };
      } catch (err) {
        return { count: 0, showTabDot: false };
      }
    };

    const applyNotifyBadge = () => {
      const profileButton = this.querySelector('ion-tab-button[tab="tu"]');
      if (!profileButton) return;
      if (isAppTitlebarEnabled()) {
        profileButton.classList.remove('has-unread');
        return;
      }
      const hasUnread = document.body.classList.contains('has-unread-notify');
      profileButton.classList.toggle('has-unread', hasUnread);
    };

    const applyChatUnreadBadge = (state = readChatUnreadState()) => {
      const chatButton = this.querySelector('ion-tab-button[tab="chat"]');
      if (!chatButton) return;
      const unread = Math.max(0, Math.round(Number(state && state.count) || 0));
      const showTabDot = Boolean(state && state.showTabDot);
      chatButton.classList.toggle('has-unread', showTabDot);
      if (showTabDot && unread > 0) {
        chatButton.setAttribute('data-unread-count', String(unread));
      } else {
        chatButton.removeAttribute('data-unread-count');
      }
    };

    const readStoredTab = () => {
      try {
        return localStorage.getItem(TAB_STORAGE_KEY);
      } catch (err) {
        return null;
      }
    };

    const writeStoredTab = (tab) => {
      const normalized = normalizeTab(tab);
      if (!isAllowedTab(normalized)) return;
      try {
        localStorage.setItem(TAB_STORAGE_KEY, normalized);
      } catch (err) {
        // no-op
      }
    };

    const forceTab = (tab) => {
      if (!tabsEl || typeof tabsEl.select !== 'function') return;
      const normalizedTab = normalizeTab(tab);
      if (!normalizedTab || !isAllowedTab(normalizedTab)) return;
      forcingTab = true;
      return tabsEl
        .select(normalizedTab)
        .then(() => {
          applyTabBarVisibility();
          if (!normalizedTab || !isAllowedTab(normalizedTab)) return;
          window.dispatchEvent(
            new CustomEvent('app:tab-change', {
              detail: { tab: normalizedTab }
            })
          );
        })
        .catch(() => {})
        .finally(() => {
          setTimeout(() => {
            forcingTab = false;
          }, 0);
        });
    };

    const resolvePreferredTab = ({ preferred = '' } = {}) => {
      const allowedTabs = getAllowedTabs();
      const preferredTab = normalizeTab(preferred);
      if (preferredTab && allowedTabs.includes(preferredTab)) {
        return preferredTab;
      }
      const storedTab = normalizeTab(readStoredTab());
      if (storedTab && allowedTabs.includes(storedTab)) {
        return storedTab;
      }
      const selectedFromAttr = normalizeTab(tabsEl?.getAttribute('selected-tab') || '');
      const selectedFromProp =
        tabsEl && typeof tabsEl.selectedTab === 'string' ? normalizeTab(tabsEl.selectedTab) : '';
      const selectedTab = selectedFromProp || selectedFromAttr;
      if (selectedTab && allowedTabs.includes(selectedTab)) {
        return selectedTab;
      }
      return allowedTabs[0] || 'home';
    };

    const applyTabVisibility = () => {
      const allowedTabs = getAllowedTabs();
      TAB_ORDER.forEach((tab) => {
        const tabButton = this.querySelector(`ion-tab-button[tab="${tab}"]`);
        const premiumLocked = isPremiumLockedTab(tab);
        if (tabButton) {
          tabButton.hidden = !allowedTabs.includes(tab) && !premiumLocked;
          tabButton.classList.toggle('is-premium-locked', premiumLocked);
          const crown = tabButton.querySelector('.app-tab-premium-crown');
          if (crown) crown.hidden = !premiumLocked;
        }
        const tabPane = this.querySelector(`ion-tab[tab="${tab}"]`);
        if (tabPane) {
          tabPane.hidden = !allowedTabs.includes(tab);
        }
      });
      applyTabBarVisibility();
      const selectedFromAttr = normalizeTab(tabsEl?.getAttribute('selected-tab') || '');
      const selectedFromProp =
        tabsEl && typeof tabsEl.selectedTab === 'string' ? normalizeTab(tabsEl.selectedTab) : '';
      const selectedTab = selectedFromProp || selectedFromAttr;
      const preferredTab = isTabsLocked() ? getLoginTargetTab() : resolvePreferredTab();
      if (!selectedTab || selectedTab !== preferredTab || !allowedTabs.includes(selectedTab)) {
        writeStoredTab(preferredTab);
        forceTab(preferredTab);
      }
    };

    const isLoggedIn = () => {
      const user = window.user;
      return Boolean(user && user.id !== undefined && user.id !== null);
    };
    const applyTabBarVisibility = () => {
      if (!tabBarEl) return;
      const allowedTabs = getAllowedTabs();
      const currentTab = getCurrentSelectedTab();
      const legacyAndroid =
        document.body && document.body.classList.contains('app-android-legacy-webview');
      const hideForProfileLogin = legacyAndroid
        ? (currentTab === 'tu' && !isLoggedIn())
        : (hideProfileAuthTabBar || (currentTab === 'tu' && !isLoggedIn()));
      tabBarEl.hidden = allowedTabs.length < 2 || hideForProfileLogin;
    };
    wasLoggedIn = isLoggedIn();

    const isTabsLocked = () => hasLoginTabsLock() && !isLoggedIn();

    const openLoginModal = async (locked) => {
      if (typeof window.openLoginModal !== 'function') return;
      await window.openLoginModal({ locked: Boolean(locked) });
    };

    const applyTabButtonLock = (locked) => {
      const buttons = Array.from(this.querySelectorAll('ion-tab-button[tab]'));
      const loginTargetTab = getLoginTargetTab();
      buttons.forEach((button) => {
        const tab = button.getAttribute('tab');
        const disabled = Boolean(locked && tab !== loginTargetTab);
        button.disabled = disabled;
        button.setAttribute('aria-disabled', disabled ? 'true' : 'false');
      });
    };

    const enforceLoginTabsLock = (openLogin = true) => {
      const locked = isTabsLocked();
      const loginTargetTab = getLoginTargetTab();
      applyTabButtonLock(locked);
      if (!locked) return;
      writeStoredTab(loginTargetTab);
      forceTab(loginTargetTab);
      // login modal removed — user stays on Profile tab
    };

    this._tabBarClickHandler = (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const tabButton = target ? target.closest('ion-tab-button[tab]') : null;
      if (!tabButton) return;
      if (pendingTabNavigation) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const tab = normalizeTab(tabButton.getAttribute('tab'));
      if (!tab) return;
      if (isPremiumLockedTab(tab)) {
        event.preventDefault();
        event.stopPropagation();
        window.openPremiumPurchasePreview?.();
        return;
      }
      if (!isAllowedTab(tab)) return;

      const loginTargetTab = getLoginTargetTab();
      if (isTabsLocked() && tab !== loginTargetTab) {
        event.preventDefault();
        event.stopPropagation();
        forceTab(loginTargetTab);
        return;
      }

      const notifyTabClick = () => window.dispatchEvent(
        new CustomEvent('app:tab-user-click', { detail: { tab } })
      );
      const currentTab = getCurrentSelectedTab();
      if (tab !== currentTab && typeof window.maybeShowInterstitialAtBreak === 'function') {
        event.preventDefault();
        event.stopPropagation();
        pendingTabNavigation = true;
        const practiceState = currentTab === 'freeride'
          ? this.querySelector('page-free-ride')?.state : null;
        const busyPractice = practiceState?.isRecording || practiceState?.isTranscribing;
        Promise.resolve(busyPractice
          ? false
          : window.maybeShowInterstitialAtBreak('tab-change'))
          .catch((error) => { console.warn('[AdMob] Cambio de pestaña:', error); })
          .finally(() => {
            pendingTabNavigation = false;
            notifyTabClick();
            writeStoredTab(tab);
            forceTab(tab);
          });
      } else {
        notifyTabClick();
      }
    };
    tabBarEl?.addEventListener('click', this._tabBarClickHandler, true);

    this._tabChangeHandler = (event) => {
      const tab = normalizeTab(event && event.detail ? event.detail.tab : null);
      if (!tab || !isAllowedTab(tab) || forcingTab) return;

      const loginTargetTab = getLoginTargetTab();
      if (isTabsLocked() && tab !== loginTargetTab) {
        forceTab(loginTargetTab);
        return;
      }

      writeStoredTab(tab);
      applyTabBarVisibility();
      if (tab === 'tu') {
        const profileButton = this.querySelector('ion-tab-button[tab="tu"]');
        profileButton?.classList.remove('has-unread');
      }
      window.dispatchEvent(
        new CustomEvent('app:tab-change', {
          detail: { tab }
        })
      );
    };
    tabsEl?.addEventListener('ionTabsDidChange', this._tabChangeHandler);

    this._tabsLockChangeHandler = () => {
      enforceLoginTabsLock(false);
    };
    window.addEventListener('app:tabs-lock-change', this._tabsLockChangeHandler);

    this._repeatOnboardingHandler = () => {
      forceTab('tu');
      if (tabBarEl) tabBarEl.hidden = true;
    };
    window.addEventListener('app:repeat-onboarding', this._repeatOnboardingHandler);

    this._userChangeHandler = () => {
      const nowLoggedIn = isLoggedIn();
      const justLoggedIn = !wasLoggedIn && nowLoggedIn;
      wasLoggedIn = nowLoggedIn;
      applyTabVisibility();
      applyChatUnreadBadge();
      enforceLoginTabsLock(false);
      applyTabBarVisibility();
      if (justLoggedIn) {
        const nextTab = resolvePreferredTab({ preferred: 'home' });
        writeStoredTab(nextTab);
        forceTab(nextTab);
      }
    };
    window.addEventListener('app:user-change', this._userChangeHandler);

    this._localeChangeHandler = (event) => {
      const nextLocale = event && event.detail ? event.detail.locale : '';
      applyTabLabels(nextLocale);
    };
    window.addEventListener('app:locale-change', this._localeChangeHandler);

    this._tabVisibilityChangeHandler = () => {
      applyTabVisibility();
      const currentTab = getCurrentSelectedTab();
      const nextTab = getAllowedTabs()[0] || 'home';
      if (currentTab && !isAllowedTab(currentTab)) {
        writeStoredTab(nextTab);
        forceTab(nextTab);
        return;
      }
      const storedTab = normalizeTab(readStoredTab());
      if (storedTab && !isAllowedTab(storedTab)) {
        writeStoredTab(nextTab);
      }
    };
    window.addEventListener('app:tab-visibility-change', this._tabVisibilityChangeHandler);
    window.addEventListener('app:reference-tab-enabled-change', this._tabVisibilityChangeHandler);

    this._chatUnreadChangeHandler = (event) => {
      const currentUserId = getCurrentUserId();
      const detail = event && event.detail ? event.detail : {};
      const detailUserId =
        detail.userId !== undefined && detail.userId !== null ? String(detail.userId) : '';
      if (detailUserId && currentUserId && detailUserId !== currentUserId) return;
      applyChatUnreadBadge(detail);
    };
    window.addEventListener('app:chat-unread-change', this._chatUnreadChangeHandler);

    this._notifyChangeHandler = () => applyNotifyBadge();
    window.addEventListener('app:notifications-change', this._notifyChangeHandler);
    this._titlebarChangeHandler = () => applyNotifyBadge();
    window.addEventListener('app:titlebar-enabled-change', this._titlebarChangeHandler);

    this._profileAuthViewChangeHandler = (event) => {
      const detail = event && event.detail ? event.detail : {};
      hideProfileAuthTabBar = detail.hideTabBar === true;
      applyTabBarVisibility();
    };
    window.addEventListener('app:profile-auth-view-change', this._profileAuthViewChangeHandler);

    applyTabVisibility();
    applyChatUnreadBadge();
    applyNotifyBadge();
    applyTabBarVisibility();

    if (isTabsLocked()) {
      enforceLoginTabsLock(false);
      forceTab(getLoginTargetTab())?.finally(() => {
        requestAnimationFrame(finishTabsHydration);
      });
      return;
    }

    const storedTab = normalizeTab(readStoredTab());
    const preferredTab = storedTab && isAllowedTab(storedTab)
      ? storedTab
      : initialSelectedTab;
    if (storedTab && !isAllowedTab(storedTab)) {
      writeStoredTab(getAllowedTabs()[0] || 'home');
    }
    forceTab(preferredTab)?.finally(() => {
      requestAnimationFrame(finishTabsHydration);
    });
  }

  disconnectedCallback() {
    const tabBarEl = this.querySelector('ion-tab-bar');
    if (tabBarEl && this._tabBarClickHandler) {
      tabBarEl.removeEventListener('click', this._tabBarClickHandler, true);
    }

    const tabsEl = this.querySelector('ion-tabs');
    if (tabsEl && this._tabChangeHandler) {
      tabsEl.removeEventListener('ionTabsDidChange', this._tabChangeHandler);
    }

    if (this._tabsLockChangeHandler) {
      window.removeEventListener('app:tabs-lock-change', this._tabsLockChangeHandler);
    }
    if (this._repeatOnboardingHandler) {
      window.removeEventListener('app:repeat-onboarding', this._repeatOnboardingHandler);
    }

    if (this._userChangeHandler) {
      window.removeEventListener('app:user-change', this._userChangeHandler);
    }

    if (this._localeChangeHandler) {
      window.removeEventListener('app:locale-change', this._localeChangeHandler);
    }

    if (this._tabVisibilityChangeHandler) {
      window.removeEventListener('app:tab-visibility-change', this._tabVisibilityChangeHandler);
      window.removeEventListener('app:reference-tab-enabled-change', this._tabVisibilityChangeHandler);
    }

    if (this._chatUnreadChangeHandler) {
      window.removeEventListener('app:chat-unread-change', this._chatUnreadChangeHandler);
    }

    if (this._notifyChangeHandler) {
      window.removeEventListener('app:notifications-change', this._notifyChangeHandler);
    }
    if (this._titlebarChangeHandler) {
      window.removeEventListener('app:titlebar-enabled-change', this._titlebarChangeHandler);
    }

    if (this._profileAuthViewChangeHandler) {
      window.removeEventListener('app:profile-auth-view-change', this._profileAuthViewChangeHandler);
    }
  }
}

customElements.define('tabs-page', TabsPage);
