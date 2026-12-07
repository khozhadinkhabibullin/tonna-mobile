/* Local demo only. No network, identity verification or real eGov credentials. */
(() => {
  'use strict';
  class MockEgovService {
    async getDocuments(role, signal, simulateError = false) {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(resolve, 2200);
        signal.addEventListener('abort', () => {
          clearTimeout(timer);
          reject(new DOMException('Cancelled', 'AbortError'));
        }, { once: true });
      });
      if (simulateError) throw new Error('Демонстрационная ошибка получения документов.');
      const documents = [{ id: 'identity', title: 'Удостоверение личности (УДВ)', number: 'DEMO-000001', fields: [['Владелец', 'ТЕСТОВЫЙ ПОЛЬЗОВАТЕЛЬ'], ['ИИН', 'Не используется'], ['Срок действия', 'Тестовые данные']] }];
      documents.push(
        { id: 'licence', title: 'Водительские права', number: 'DEMO-000002', fields: [['Владелец', 'ТЕСТОВЫЙ ПОЛЬЗОВАТЕЛЬ'], ['Категории', 'B, C, CE'], ['Срок действия', 'Тестовые данные']] },
        { id: 'vehicle', title: 'Техпаспорт', number: 'DEMO-000003', fields: [['Транспорт', 'ТЕСТОВЫЙ ГРУЗОВИК'], ['Госномер', 'DEMO'], ['Владелец', 'ТЕСТОВЫЙ ПОЛЬЗОВАТЕЛЬ']] },
      );
      return documents.sort((a, b) => ['identity', 'vehicle', 'licence'].indexOf(a.id) - ['identity', 'vehicle', 'licence'].indexOf(b.id));
    }
  }
  const service = new MockEgovService();
  const sessions = new Map();
  let controller = null;
  let activeId = null;
  let navigation = null;
  let showPhotos = null;
  const documentImage = doc => ({ id: `document-${doc.id}`, src: `assets/document-${doc.id}.svg`, alt: doc.title });
  const panel = () => document.getElementById('egovPanel');
  const body = () => document.getElementById('egovBody');
  const session = id => {
    if (!sessions.has(id)) sessions.set(id, { documents: [], updated: null });
    return sessions.get(id);
  };
  const button = (label, action, primary = false) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = primary ? 'egov-primary' : 'egov-action';
    el.textContent = label;
    el.addEventListener('click', action);
    return el;
  };
  const text = (parent, tag, value, className = '') => {
    const el = document.createElement(tag);
    el.textContent = value;
    el.className = className;
    parent.append(el);
    return el;
  };
  function brands(parent) {
    const group = text(parent, 'div', '', 'gov-brand-lockup');
    for (const [src, alt] of [['assets/egov-logo.png', 'eGov'], ['assets/tonna-mark.svg', 'TONNA']]) {
      if (group.children.length) text(group, 'span', '+', 'gov-brand-plus');
      const image = document.createElement('img');
      image.src = src; image.alt = alt; image.width = alt === 'eGov' ? 132 : 72; image.height = 72;
      image.className = alt === 'eGov' ? 'gov-egov-logo' : 'gov-tonna-logo';
      group.append(image);
    }
    return group;
  }
  function go(step, documentId) {
    navigation({ view: 'egov', egovStep: step, documentId, scrollTop: 0 });
  }
  function cancel() {
    controller?.abort();
    controller = null;
  }
  async function load(profile, simulateError) {
    go('loading');
    const request = new AbortController();
    controller = request;
    try {
      const documents = await service.getDocuments(profile.role, request.signal, simulateError);
      if (request.signal.aborted || activeId !== profile.id) return;
      const data = session(profile.id);
      data.documents = documents;
      data.updated = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
      controller = null;
      // Replace the loading entry: Back never restarts an old request.
      navigation({ view: 'egov', egovStep: 'list', scrollTop: 0 }, { push: false });
      history.replaceState({ ...history.state, egovStep: 'list' }, '', '#egov');
    } catch (error) {
      if (request.signal.aborted || activeId !== profile.id) return;
      controller = null;
      navigation({ view: 'egov', egovStep: 'error', scrollTop: 0 }, { push: false });
      history.replaceState({ ...history.state, egovStep: 'error' }, '', '#egov');
    }
  }
  window.TonnaEgov = {
    reset() { cancel(); activeId = null; sessions.clear(); },
    sync(profile, state, navigate, openPhotos) {
      navigation = navigate;
      if (openPhotos) showPhotos = openPhotos;
      if (activeId !== profile?.id || state.view !== 'egov' || state.egovStep !== 'loading') cancel();
      activeId = profile?.id;
      if (!profile) return;
      const data = session(profile.id);
      if (state.view === 'profile') {
        const host = panel();
        host.replaceChildren();
        const entry = button('', () => go(data.documents.length ? 'list' : 'consent'));
        entry.classList.add('gov-entry');
        text(entry, 'span', '▥', 'gov-entry-icon');
        const copy = text(entry, 'span', '', 'egov-card-copy');
        text(copy, 'strong', 'Госсервисы');
        text(copy, 'span', 'Цифровые документы · eGov', 'egov-card-hint');
        text(copy, 'span', data.documents.length ? '3 документа' : 'Подключить', 'egov-card-status');
        text(entry, 'span', '→', 'gov-entry-arrow');
        entry.setAttribute('aria-label', 'Госсервисы');
        host.append(entry);
        return;
      }
      if (state.view !== 'egov') return;
      const host = body();
      host.replaceChildren();
      const step = state.egovStep || 'consent';
      document.getElementById('egovScreen').classList.toggle('gov-is-loading', step === 'loading');
      document.getElementById('egovScreen').classList.toggle('gov-is-consent', step === 'consent');
      document.getElementById('egovHeading').textContent = step === 'document' ? 'Документ' : 'Госсервисы';
      // The single prototype disclosure lives on the connection screen.
      if (step === 'consent') {
        const intro = text(host, 'div', '', 'gov-intro');
        brands(intro);
        text(intro, 'h2', 'Добавить цифровые документы');
        text(intro, 'span', 'МАКЕТ', 'gov-intro-badge');
        const features = text(host, 'div', '', 'gov-features');
        for (const [icon, title, description] of [
          ['✓', 'Документы всегда под рукой', 'Удостоверение личности, техпаспорт и водительские права — в одном разделе.'],
          ['◇', 'Всё в одном разделе', 'Удобный доступ к личным документам и документам на автомобиль.'],
          ['▤', 'Откройте документ в приложении', 'Нажмите на карточку, чтобы рассмотреть изображение целиком.'],
        ]) {
          const feature = text(features, 'div', '', 'gov-feature');
          const symbol = text(feature, 'span', icon, 'gov-feature-icon'); symbol.setAttribute('aria-hidden', 'true');
          const copy = text(feature, 'div', '', 'egov-card-copy');
          text(copy, 'h3', title); text(copy, 'p', description);
        }
        const footer = text(host, 'div', '', 'gov-consent-footer');
        const tools = document.createElement('details');
        tools.className = 'gov-demo-tools';
        text(tools, 'summary', 'Настройки демо');
        const errorLabel = document.createElement('label');
        errorLabel.className = 'egov-check egov-note';
        const errorCheck = document.createElement('input');
        errorCheck.type = 'checkbox'; errorCheck.id = 'egovSimulateError';
        errorLabel.append(errorCheck, document.createTextNode('Имитировать ошибку загрузки'));
        tools.append(errorLabel); footer.append(tools);
        footer.append(button('Согласен, продолжить', () => load(profile, errorCheck.checked), true));
        text(footer, 'p', 'Макет интерфейса: условные изображения, без персональных данных и подключения к eGov.', 'gov-consent-legal');
      } else if (step === 'loading') {
        const loading = text(host, 'div', '', 'gov-loading');
        text(loading, 'span', 'ГОССЕРВИСЫ', 'gov-loading-eyebrow');
        brands(loading);
        const progress = text(loading, 'div', '', 'gov-progress');
        progress.setAttribute('aria-hidden', 'true');
        text(progress, 'span', '');
        const status = text(loading, 'h2', 'Загружаем документы…');
        status.setAttribute('role', 'status');
        text(loading, 'p', 'Удостоверение личности, права и техпаспорт', 'gov-loading-description');

        loading.append(button('Отменить', () => go(data.documents.length ? 'list' : 'consent')));
        // Historical loading routes are safe to retry, never left spinning.
        setTimeout(() => {
          if (!controller && activeId === profile.id && !host.querySelector('button[data-retry]') && host === body() && host.textContent.includes('Загружаем')) {
            const retry = button('Начать заново', () => go('consent')); retry.dataset.retry = 'true'; host.append(retry);
          }
        }, 1300);
      } else if (step === 'error') {
        const message = text(host, 'p', 'Не удалось получить тестовые документы', 'egov-lead');
        message.setAttribute('role', 'alert');
        text(host, 'p', 'Это демонстрационная ошибка, не ответ сервиса eGov.', 'egov-note');
        host.append(button('ПОВТОРИТЬ →', () => load(profile, false), true));
      } else if (step === 'document') {
        const doc = data.documents.find(item => item.id === state.documentId);
        if (!doc) {
          text(host, 'p', 'Документ отключён или недоступен.');
          host.append(button('К списку', () => go('list')));
          return;
        }
        text(host, 'h2', doc.title);
        const preview = button('', () => {
          if (showPhotos) showPhotos(doc.title, [documentImage(doc)], preview);
        });
        preview.classList.add('gov-image-preview');
        preview.setAttribute('aria-label', `Открыть на весь экран: ${doc.title}`);
        const image = document.createElement('img');
        image.src = documentImage(doc).src; image.alt = doc.title;
        preview.append(image); host.append(preview);
        text(host, 'p', 'Нажмите на изображение, чтобы открыть на весь экран.', 'egov-note');
        host.append(button('К списку документов', () => go('list')));
      } else if (step === 'disconnect') {
        text(host, 'h2', 'Отключить документы?');
        text(host, 'p', 'Все тестовые документы текущего профиля будут удалены из памяти.', 'egov-description');
        host.append(button('УДАЛИТЬ И ОТКЛЮЧИТЬ', () => {
          sessions.delete(profile.id);
          navigation({ view: 'profile', scrollTop: 0 });
        }, true));
        host.append(button('Оставить документы', () => go('list')));
      } else {
        const listHeader = text(host, 'div', '', 'gov-list-header');
        text(listHeader, 'span', 'ЦИФРОВЫЕ ДОКУМЕНТЫ', 'gov-section-label');
        text(listHeader, 'h2', 'Мои документы');
        text(listHeader, 'p', 'Удостоверение личности, техпаспорт и права', 'egov-note');
        if (!data.documents.length) {
          text(host, 'p', 'Тестовые документы не подключены.', 'egov-description');
          host.append(button('ПОДКЛЮЧИТЬ · ДЕМО →', () => go('consent'), true));
        } else {
          text(host, 'p', `Обновлено в ${data.updated}`, 'egov-note');
          for (const doc of data.documents) {
            const row = button('', () => go('document', doc.id));
            row.classList.add('egov-document-row', 'gov-document', `gov-card-${doc.id}`);
            row.setAttribute('aria-label', `${doc.title} →`);
            const thumb = document.createElement('img');
            thumb.className = 'gov-document-image';
            thumb.src = documentImage(doc).src; thumb.alt = '';
            row.append(thumb);
            const copy = text(row, 'span', '', 'egov-card-copy');
            text(copy, 'strong', doc.title);
            const description = doc.id === 'identity' ? 'Документ, удостоверяющий личность' : doc.id === 'licence' ? 'Категории B, C, CE' : 'Свидетельство о регистрации ТС';
            text(copy, 'span', description, 'egov-card-hint');

            text(row, 'span', '›', 'gov-doc-chevron');
            host.append(row);
          }
          host.append(button('Обновить документы', () => go('consent')));
          host.append(button('Отключить', () => go('disconnect')));
        }
      }
    },
  };
})();
