(() => {
  'use strict';

  const SITE_SCRIPT_VERSION = '2026.08.21';
  const LIVE_SHARE_REVISION = 'qqd-upgrade-2';

  const SELECTORS = {
    tabs: '[role="tab"]',
    tabLists: '[role="tablist"]',
    navLinks: 'nav a[href^="#"], .nav-link[href^="#"], a[data-nav-link], .nav-links a[href^="#"]',
    reveal: '[data-reveal], .reveal, .service-card, .card, .content-section, .faq-item, .contact-card',
    faqButtons: '.faq-question, .faq-toggle, [data-faq-question]',
    form: 'form[data-contact-form], #contact-form, form.contact-form',
  };

  const reducedMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const supportsObserver = 'IntersectionObserver' in window;
  const prefersReducedMotion = () => reducedMotionQuery?.matches ?? false;
  const query = (selector, root = document) => root.querySelector(selector);
  const queryAll = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  function setClass(element, className, enabled) {
    element?.classList.toggle(className, enabled);
  }

  function initTabs() {
    queryAll(SELECTORS.tabLists).forEach((tabList) => {
      const tabs = queryAll(SELECTORS.tabs, tabList);
      if (!tabs.length) return;

      const activateTab = (tab, moveFocus = false) => {
        if (!tabs.includes(tab)) return;

        tabs.forEach((item) => {
          const selected = item === tab;
          item.setAttribute('aria-selected', String(selected));
          item.tabIndex = selected ? 0 : -1;
          setClass(item, 'active', selected);

          const panelId = item.getAttribute('aria-controls');
          const panel = panelId ? document.getElementById(panelId) : null;
          if (panel) {
            panel.hidden = !selected;
            panel.setAttribute('aria-hidden', String(!selected));
          }
        });

        if (moveFocus) tab.focus();
      };

      const initialTab = tabs.find((tab) => tab.getAttribute('aria-selected') === 'true') || tabs[0];
      tabs.forEach((tab, index) => {
        tab.setAttribute('aria-selected', String(tab === initialTab));
        tab.tabIndex = tab === initialTab ? 0 : -1;
        tab.addEventListener('click', () => activateTab(tab));
        tab.addEventListener('keydown', (event) => {
          const key = event.key;
          const currentIndex = tabs.indexOf(tab);
          let nextIndex = currentIndex;

          if (key === 'ArrowRight' || key === 'ArrowDown') nextIndex = (currentIndex + 1) % tabs.length;
          if (key === 'ArrowLeft' || key === 'ArrowUp') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
          if (key === 'Home') nextIndex = 0;
          if (key === 'End') nextIndex = tabs.length - 1;

          if (nextIndex !== currentIndex || key === 'Home' || key === 'End') {
            event.preventDefault();
            activateTab(tabs[nextIndex], true);
          } else if (key === 'Enter' || key === ' ') {
            event.preventDefault();
            activateTab(tab);
          }
        });
      });

      activateTab(initialTab);
    });
  }

  function initMobileNavigation() {
    const toggle = query('.mobile-menu-toggle, [data-mobile-menu-toggle]');
    const menu = query('#primary-navigation, .nav-links, .nav-menu, .main-nav, [data-nav-menu]');
    if (!toggle || !menu) return;

    const mobileQuery = window.matchMedia('(max-width: 768px)');
    const links = queryAll('a', menu);
    const closeMenu = (restoreFocus = false) => {
      setClass(menu, 'is-open', false);
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Open navigation menu');
      toggle.textContent = '☰';
      menu.setAttribute('aria-hidden', String(mobileQuery.matches));
      if (restoreFocus) toggle.focus({ preventScroll: true });
    };
    const openMenu = () => {
      setClass(menu, 'is-open', true);
      toggle.setAttribute('aria-expanded', 'true');
      toggle.setAttribute('aria-label', 'Close navigation menu');
      toggle.textContent = '✕';
      menu.setAttribute('aria-hidden', 'false');
      query('a, button, [tabindex]:not([tabindex="-1"])', menu)?.focus({ preventScroll: true });
    };

    toggle.setAttribute('aria-controls', menu.id || toggle.getAttribute('aria-controls') || 'primary-navigation');
    if (toggle.getAttribute('aria-expanded') !== 'true') closeMenu();
    toggle.addEventListener('click', () => toggle.getAttribute('aria-expanded') === 'true' ? closeMenu() : openMenu());
    links.forEach((link) => link.addEventListener('click', () => {
      if (mobileQuery.matches) closeMenu();
    }));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') closeMenu(true);
    });
    const syncMenu = () => {
      if (!mobileQuery.matches) closeMenu();
      else menu.setAttribute('aria-hidden', String(toggle.getAttribute('aria-expanded') !== 'true'));
    };
    window.addEventListener('resize', syncMenu, { passive: true });
    mobileQuery.addEventListener?.('change', syncMenu);
  }

  function initNavigation() {
    const links = queryAll(SELECTORS.navLinks);
    const targets = links.map((link) => {
      const hash = link.getAttribute('href');
      if (!hash || hash === '#') return null;
      const section = document.getElementById(hash.slice(1));
      return section ? { link, section } : null;
    }).filter(Boolean);
    if (!targets.length) return;

    const markActive = (section) => {
      const activeId = section?.id;
      links.forEach((link) => {
        const active = link.getAttribute('href') === `#${activeId}`;
        setClass(link, 'active', active);
        if (active) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      });
    };

    if (supportsObserver) {
      const observer = new IntersectionObserver((entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting)
          .sort((first, second) => second.intersectionRatio - first.intersectionRatio);
        if (visible[0]) markActive(visible[0].target);
      }, { threshold: [0.2, 0.45, 0.7], rootMargin: '-12% 0px -55% 0px' });
      targets.forEach(({ section }) => observer.observe(section));
    }

    links.forEach((link) => link.addEventListener('click', (event) => {
      const hash = link.getAttribute('href');
      const target = hash ? document.getElementById(hash.slice(1)) : null;
      if (!hash || hash === '#' || !target) return;
      event.preventDefault();
      target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    }));
  }

  function initReveal() {
    const items = queryAll(SELECTORS.reveal);
    if (!items.length) return;
    if (!supportsObserver || prefersReducedMotion()) {
      items.forEach((item) => item.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        currentObserver.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -10% 0px' });
    items.forEach((item, index) => {
      item.classList.add('reveal-item');
      item.style.transitionDelay = `${Math.min(index % 4, 3) * 70}ms`;
      observer.observe(item);
    });
  }

  function initForm() {
    const form = query(SELECTORS.form);
    if (!form) return;
    form.noValidate = true;
    const fields = {
      name: query('input[name="name"], #name', form),
      email: query('input[type="email"], input[name="email"], #email', form),
      message: query('textarea[name="message"], #message', form),
    };
    const submit = query('button[type="submit"]', form);
    const originalSubmitLabel = submit?.textContent || 'Send inquiry';
    let submitting = false;

    const setFieldState = (field, valid, message = '') => {
      if (!field) return;
      const wrapper = field.closest('.form-group, .field, .input-wrap') || field.parentElement;
      const errorNode = wrapper?.querySelector('.field-error, .error-message, .form-error');
      setClass(wrapper, 'has-error', !valid && Boolean(message));
      setClass(wrapper, 'is-valid', valid);
      field.setAttribute('aria-invalid', String(!valid && Boolean(message)));
      if (errorNode) {
        errorNode.textContent = message;
        errorNode.hidden = !message;
      }
    };
    const validate = () => {
      let valid = true;
      const checks = [
        [fields.name, (value) => !value ? 'Please enter your name.' : value.length < 2 ? 'Your name looks too short.' : ''],
        [fields.email, (value) => !value ? 'Please enter your email address.' : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? '' : 'Please enter a valid email address.'],
        [fields.message, (value) => !value ? 'Please enter your message.' : value.length < 10 ? 'Your message should be a little more detailed.' : value.length > 2000 ? 'Your message is too long. Please keep it under 2000 characters.' : ''],
      ];
      checks.forEach(([field, getError]) => {
        if (!field) return;
        const error = getError(field.value.trim());
        setFieldState(field, !error, error);
        if (error) valid = false;
      });
      return valid;
    };
    const status = (message, type) => {
      let node = query('[data-form-status]', form);
      if (!node) {
        node = document.createElement('p');
        node.dataset.formStatus = 'true';
        form.appendChild(node);
      }
      node.className = `form-status form-status--${type}`;
      node.setAttribute('role', type === 'error' ? 'alert' : 'status');
      node.textContent = message;
      node.hidden = false;
    };

    Object.values(fields).filter(Boolean).forEach((field) => {
      field.addEventListener('blur', validate);
      field.addEventListener('input', () => {
        if (field.getAttribute('aria-invalid') === 'true') validate();
      });
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (submitting) return;
      if (!validate()) {
        status('Please fix the highlighted fields and try again.', 'error');
        query('[aria-invalid="true"]', form)?.focus({ preventScroll: true });
        return;
      }
      if (!submit) return;
      submitting = true;
      submit.disabled = true;
      submit.textContent = 'Sending...';
      try {
        const response = await fetch(form.getAttribute('action') || 'submit_form.php', {
          method: 'POST', body: new FormData(form), headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || (result.success !== true && result.success !== 'true')) throw new Error(result.message || `Request failed with status ${response.status}`);
        status('Message Sent Successfully', 'success');
        form.reset();
        Object.values(fields).filter(Boolean).forEach((field) => setFieldState(field, false));
      } catch {
        status('Something went wrong. Please try again.', 'error');
      } finally {
        submitting = false;
        submit.disabled = false;
        submit.textContent = originalSubmitLabel;
      }
    });
  }

  function initTestimonialForm() {
    const form = query('[data-testimonial-form]');
    if (!form) return;
    const name = query('#testimonial-name', form);
    const message = query('#testimonial-message', form);
    const submit = query('button[type="submit"]', form);
    let submitting = false;

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (submitting || !name?.value.trim() || !message?.value.trim()) return;
      submitting = true;
      if (submit) {
        submit.disabled = true;
        submit.textContent = 'Sending...';
      }
      let statusNode = query('[data-testimonial-status]', form);
      if (!statusNode) {
        statusNode = document.createElement('p');
        statusNode.dataset.testimonialStatus = 'true';
        form.appendChild(statusNode);
      }
      try {
        const response = await fetch(form.action, {
          method: 'POST',
          body: new FormData(form),
          headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || (result.success !== true && result.success !== 'true')) throw new Error('Submission failed');
        statusNode.className = 'form-status form-status--success';
        statusNode.setAttribute('role', 'status');
        statusNode.textContent = 'Thank you for sharing your feedback.';
        form.reset();
      } catch {
        statusNode.className = 'form-status form-status--error';
        statusNode.setAttribute('role', 'alert');
        statusNode.textContent = 'Unable to submit feedback. Please try again.';
      } finally {
        submitting = false;
        if (submit) {
          submit.disabled = false;
          submit.textContent = 'Submit feedback';
        }
      }
    });
  }

  function initBackToTop() {
    const button = query('#back-to-top, .back-to-top, [data-back-to-top]');
    if (!button) return;
    const update = () => {
      const visible = window.scrollY > 400;
      button.hidden = !visible;
      button.setAttribute('aria-hidden', String(!visible));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    button.addEventListener('click', (event) => {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    });
  }

  function initFaq() {
    queryAll(SELECTORS.faqButtons).forEach((button, index) => {
      const answer = button.nextElementSibling || query('.faq-answer', button.parentElement);
      if (!answer) return;
      if (!answer.id) answer.id = `faq-answer-${index + 1}`;
      const setState = (open) => {
        button.setAttribute('aria-expanded', String(open));
        button.setAttribute('aria-controls', answer.id);
        answer.hidden = !open;
        answer.setAttribute('aria-hidden', String(!open));
      };
      setState(button.getAttribute('aria-expanded') === 'true');
      button.addEventListener('click', () => setState(button.getAttribute('aria-expanded') !== 'true'));
      button.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          button.click();
        } else if (event.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') {
          setState(false);
        }
      });
    });
  }

  function initFooterYear() {
    const year = String(new Date().getFullYear());
    queryAll('[data-current-year], .footer-year, footer time, time[datetime]').forEach((node) => {
      if (node.tagName === 'TIME') node.dateTime = year;
      node.textContent = node.textContent.replace(/\d{4}/, year) || year;
    });
  }

  function init() {
    document.documentElement.dataset.siteScriptVersion = SITE_SCRIPT_VERSION;
    document.documentElement.dataset.liveShareRevision = LIVE_SHARE_REVISION;
    document.documentElement.classList.toggle('reduced-motion', prefersReducedMotion());
    initTabs();
    initMobileNavigation();
    initNavigation();
    initReveal();
    initForm();
    initTestimonialForm();
    initBackToTop();
    initFaq();
    initFooterYear();
    reducedMotionQuery?.addEventListener?.('change', (event) => {
      document.documentElement.classList.toggle('reduced-motion', event.matches);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
