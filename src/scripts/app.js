(function () {
  'use strict';

  const STORAGE_KEY = 'personal_todo_original_v2';
  const RING_CIRCUMFERENCE = 2 * Math.PI * 29;

  const QUOTES = [
    { text: 'Well begun is half done.', author: 'Aristotle' },
    { text: 'Focus on being productive instead of busy.', author: 'Tim Ferriss' },
    { text: 'Small daily improvements lead to stunning results.', author: 'Robin Sharma' },
    { text: 'Action is the foundational key to all success.', author: 'Pablo Picasso' },
    { text: 'Do what you can, with what you have, where you are.', author: 'Theodore Roosevelt' },
    { text: 'Simplicity is the ultimate sophistication.', author: 'Leonardo da Vinci' }
  ];

  const SVG_CHECK = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
  const SVG_CLOSE = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>';
  const SVG_EDIT = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  const getShortDate = (date = new Date()) => {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const getDateKey = (date = new Date()) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const getTomorrowDateKey = () => {
    const tomorrow = new Date();
    tomorrow.setHours(12, 0, 0, 0);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return getDateKey(tomorrow);
  };

  const getDateFromKey = (dateKey) => {
    const [year, month, day] = dateKey.split('-').map(Number);
    return new Date(year, month - 1, day, 12, 0, 0, 0);
  };

  const getTaskUrgency = (task) => {
    if (task.done || !task.scheduledDate) return '';

    const todayKey = getDateKey();
    const today = getDateFromKey(todayKey);
    const scheduled = getDateFromKey(task.scheduledDate);

    if (task.scheduledDate > todayKey) return '';

    if (task.scheduledDate < todayKey) {
      const daysLate = Math.max(1, Math.round((today - scheduled) / 86400000));
      if (daysLate >= 3) return 'overdue-high';
      if (daysLate >= 2) return 'overdue-medium';
      return 'overdue-mild';
    }

    const hour = new Date().getHours();
    if (hour >= 21) return 'overdue-late';
    if (hour >= 18) return 'overdue-evening';
    return '';
  };

  const isVisibleToday = (task) => {
    return !task.scheduledDate || task.scheduledDate <= getDateKey();
  };

  const isQ1Timeframe = (tf) => {
    return ['Q1 2027', 'Jan 2027', 'Feb 2027', 'Mar 2027'].includes(tf);
  };

  const defaultState = () => {
    const today = getShortDate();
    return {
      theme: 'light',
      quoteIndex: 0,
      lifetimeConquered: 0,
      scratchpad: '',
      categories: ['Project', 'Learning', 'Startup', 'Personal'],
      tasks: [
        { id: uid(), title: 'task example 4', category: 'Project', date: today, scheduledDate: getDateKey(), done: false },
        { id: uid(), title: 'task example 3', category: 'Learning', date: today, scheduledDate: getDateKey(), done: false },
        { id: uid(), title: 'task example 2', category: 'Startup', date: today, scheduledDate: getDateKey(), done: false },
        { id: uid(), title: 'task example', category: 'Personal', date: today, scheduledDate: getDateKey(), done: false }
      ],
      longTerm: [
        { id: uid(), title: 'task long term 3', category: 'Project', timeframe: 'Q1 2027', done: false },
        { id: uid(), title: 'task long term 2', category: 'Learning', timeframe: 'Feb 2027', done: false },
        { id: uid(), title: 'task long term 1', category: 'Startup', timeframe: 'Later', done: false }
      ],
      habits: [
        { id: uid(), name: 'Read Book', done: false },
        { id: uid(), name: 'Meditate 10 min', done: false },
        { id: uid(), name: 'Exercise', done: false }
      ]
    };
  };

  let state;
  let todayFilter = 'all';
  let ltFilter = 'all';
  let toastTimer = null;
  let undoCallback = null;

  const loadState = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return defaultState();
      const defaults = defaultState();
      const normalized = Object.assign(defaults, parsed);
      normalized.categories = Array.isArray(parsed.categories) && parsed.categories.length
        ? parsed.categories
        : defaults.categories;
      normalized.tasks = (parsed.tasks || defaults.tasks).map(task => ({
        ...task,
        scheduledDate: task.scheduledDate || getDateKey()
      }));
      normalized.longTerm = parsed.longTerm || defaults.longTerm;
      normalized.habits = parsed.habits || defaults.habits;
      return normalized;
    } catch {
      return defaultState();
    }
  };

  state = loadState();

  const saveState = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* ignore quota errors */
    }
  };

  const normalizeCategoryName = (name) => {
    return name.trim().replace(/\s+/g, ' ');
  };

  const getCategoryClass = (category) => {
    const builtIn = ['Project', 'Learning', 'Startup', 'Personal'];
    return builtIn.includes(category) ? category : 'Custom';
  };

  const cloneSnap = () => {
    return JSON.parse(JSON.stringify({
      tasks: state.tasks,
      longTerm: state.longTerm,
      habits: state.habits,
      lifetimeConquered: state.lifetimeConquered
    }));
  };

  const restoreSnap = (snap) => {
    state.tasks = snap.tasks;
    state.longTerm = snap.longTerm;
    state.habits = snap.habits;
    state.lifetimeConquered = snap.lifetimeConquered;
    saveState();
    renderAll();
  };

  const showToast = (message, onUndo) => {
    const toast = document.getElementById('toast');
    const msg = document.getElementById('toastMsg');
    const btn = document.getElementById('toastUndoBtn');

    msg.textContent = message;
    undoCallback = onUndo || null;
    btn.style.display = onUndo ? 'inline-block' : 'none';

    toast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('visible');
      undoCallback = null;
    }, 4000);
  };

  document.getElementById('toastUndoBtn').addEventListener('click', () => {
    if (undoCallback) {
      undoCallback();
      undoCallback = null;
    }
    document.getElementById('toast').classList.remove('visible');
    clearTimeout(toastTimer);
  });

  const ringFill = document.getElementById('progressRingFill');
  ringFill.style.strokeDasharray = `${RING_CIRCUMFERENCE}`;

  const renderHeaderAndStats = () => {
    const now = new Date();
    const hr = now.getHours();
    const greeting = hr < 12 ? 'Good morning!' : hr < 17 ? 'Good afternoon!' : 'Good evening!';
    document.getElementById('greetingText').textContent = greeting;
    document.getElementById('dateText').textContent = now.toLocaleDateString('en-US', {
      weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
    });

    const total = state.tasks.length;
    const completed = state.tasks.filter(task => task.done).length;
    const pending = total - completed;
    const pct = total === 0 ? 0 : Math.round((completed / total) * 100);

    document.getElementById('statTotal').textContent = total;
    document.getElementById('statPending').textContent = pending;
    document.getElementById('statCompleted').textContent = completed;
    document.getElementById('statLifetime').textContent = state.lifetimeConquered;

    document.getElementById('progressRingText').textContent = `${pct}%`;
    const offset = RING_CIRCUMFERENCE - (pct / 100) * RING_CIRCUMFERENCE;
    ringFill.style.strokeDashoffset = `${offset}`;
  };

  const applyTheme = () => {
    document.documentElement.setAttribute('data-theme', state.theme);
    const icon = document.getElementById('themeIcon');
    if (state.theme === 'dark') {
      icon.innerHTML = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>';
    } else {
      icon.innerHTML = '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
    }
  };

  document.getElementById('themeToggle').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    saveState();
  });

  const renderQuote = () => {
    const quote = QUOTES[state.quoteIndex % QUOTES.length];
    document.getElementById('inspQuoteText').textContent = quote.text;
    document.getElementById('inspAuthorText').textContent = `— ${quote.author}`;
  };

  document.getElementById('inspirationCard').addEventListener('click', () => {
    state.quoteIndex = (state.quoteIndex + 1) % QUOTES.length;
    saveState();
    renderQuote();
  });

  const startInlineEdit = (element, initialValue, onSave) => {
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'inline-edit';
    input.value = initialValue;
    element.replaceWith(input);
    input.focus();
    input.select();

    let finished = false;
    const finish = (save) => {
      if (finished) return;
      finished = true;
      const next = input.value.trim();
      onSave(save && next ? next : initialValue);
    };

    input.addEventListener('blur', () => finish(true));
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter') finish(true);
      if (event.key === 'Escape') finish(false);
    });
  };

  document.getElementById('todayAddForm').addEventListener('submit', event => {
    event.preventDefault();
    const input = document.getElementById('todayInput');
    const title = input.value.trim();
    if (!title) return;

    state.tasks.unshift({
      id: uid(),
      title,
      category: document.getElementById('todayCategoryButton').dataset.value,
      date: getShortDate(),
      scheduledDate: getDateKey(),
      done: false
    });
    input.value = '';
    saveState();
    renderAll();
  });

  document.querySelectorAll('[data-today-filter]').forEach(button => {
    button.addEventListener('click', () => {
      todayFilter = button.dataset.todayFilter;
      document.querySelectorAll('[data-today-filter]').forEach(filterButton => filterButton.classList.toggle('active', filterButton === button));
      renderTodayList();
    });
  });

  const renderTodayList = () => {
    const list = document.getElementById('todayList');
    list.innerHTML = '';

    const todayKey = getDateKey();
    let items = state.tasks.filter(task => {
      if (!task.scheduledDate) return true;
      return task.scheduledDate <= todayKey || task.scheduledDate === getTomorrowDateKey();
    });
    if (todayFilter === 'pending') items = items.filter(task => !task.done);
    if (todayFilter === 'completed') items = items.filter(task => task.done);

    const dueTodayItems = items.filter(task => !task.scheduledDate || task.scheduledDate <= todayKey);
    const tomorrowItems = items.filter(task => task.scheduledDate === getTomorrowDateKey());
    items = todayFilter === 'completed'
      ? dueTodayItems
      : [...dueTodayItems, ...tomorrowItems];

    if (!items.length) {
      const empty = document.createElement('li');
      empty.className = 'empty-state';
      empty.textContent = todayFilter === 'completed'
        ? 'No completed tasks yet.'
        : todayFilter === 'pending'
          ? 'All caught up!'
          : 'No tasks for today. Add one above.';
      list.appendChild(empty);
      return;
    }

    items.forEach(task => {
      const li = document.createElement('li');
      const urgencyClass = getTaskUrgency(task);
      li.className = `task-item${task.done ? ' completed' : ''}${urgencyClass ? ` ${urgencyClass}` : ''}`;
      li.dataset.cat = task.category;
      if (task.scheduledDate === getTomorrowDateKey()) {
        li.classList.add('deferred-task');
      }

      const checkbox = document.createElement('button');
      checkbox.type = 'button';
      checkbox.className = `checkbox-btn${task.done ? ' checked' : ''}`;
      checkbox.innerHTML = SVG_CHECK;
      checkbox.setAttribute('aria-label', `Mark "${task.title}" as ${task.done ? 'pending' : 'completed'}`);
      checkbox.addEventListener('click', () => {
        task.done = !task.done;
        state.lifetimeConquered = Math.max(0, state.lifetimeConquered + (task.done ? 1 : -1));
        saveState();
        renderAll();
      });

      const body = document.createElement('div');
      body.className = 'task-body';

      const title = document.createElement('span');
      title.className = 'task-title';
      title.textContent = task.title;
      title.title = 'Double-click to edit';
      title.addEventListener('dblclick', () => startInlineEdit(title, task.title, value => {
        task.title = value;
        saveState();
        renderTodayList();
      }));

      const meta = document.createElement('div');
      meta.className = 'task-meta';
      const scheduleLabel = task.scheduledDate === getTomorrowDateKey()
        ? 'Tomorrow'
        : task.date;
      meta.innerHTML = `<span class="cat-pill ${getCategoryClass(task.category)}">${task.category}</span><span class="task-date">${scheduleLabel}</span>`;
      body.append(title, meta);

      const actions = document.createElement('div');
      actions.className = 'task-actions';

      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.className = 'edit-btn';
      editButton.title = 'Edit task';
      editButton.setAttribute('aria-label', `Edit "${task.title}"`);
      editButton.innerHTML = SVG_EDIT;
      editButton.addEventListener('click', () => startInlineEdit(title, task.title, value => {
        task.title = value;
        saveState();
        renderTodayList();
      }));

      const moveButton = document.createElement('button');
      moveButton.type = 'button';
      moveButton.className = 'move-btn';
      moveButton.textContent = '→ LT';
      moveButton.addEventListener('click', () => {
        const snapshot = cloneSnap();
        state.tasks = state.tasks.filter(item => item.id !== task.id);
        state.longTerm.unshift({
          id: uid(),
          title: task.title,
          category: task.category,
          timeframe: 'Q1 2027',
          done: task.done
        });
        saveState();
        renderAll();
        showToast('Moved to Long-Term Tasks', () => restoreSnap(snapshot));
      });

      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'del-btn';
      deleteButton.title = 'Delete task';
      deleteButton.innerHTML = SVG_CLOSE;
      deleteButton.addEventListener('click', () => {
        const snapshot = cloneSnap();
        state.tasks = state.tasks.filter(item => item.id !== task.id);
        saveState();
        renderAll();
        showToast('Task deleted', () => restoreSnap(snapshot));
      });

      if (task.scheduledDate === getTomorrowDateKey()) {
        const todayButton = document.createElement('button');
        todayButton.type = 'button';
        todayButton.className = 'move-btn deferred-today-btn';
        todayButton.textContent = '→ Today';
        todayButton.addEventListener('click', () => {
          task.scheduledDate = getDateKey();
          task.date = getShortDate();
          saveState();
          renderAll();
          showToast('Task moved back to Today');
        });
        actions.append(editButton, todayButton, moveButton, deleteButton);
      } else {
        actions.append(editButton, moveButton, deleteButton);
      }
      li.append(checkbox, body, actions);
      list.appendChild(li);
    });
  };

  const setupDropdown = (rootId, buttonId, labelId, menuId, getOptions, onSelect) => {
    const root = document.getElementById(rootId);
    const button = document.getElementById(buttonId);
    const label = document.getElementById(labelId);
    const menu = document.getElementById(menuId);

    const render = () => {
      menu.innerHTML = '';
      getOptions().forEach(option => {
        const menuButton = document.createElement('button');
        menuButton.type = 'button';
        menuButton.dataset.value = option.value;
        menuButton.setAttribute('role', 'option');
        menuButton.textContent = option.label;
        menuButton.addEventListener('click', event => {
          event.stopPropagation();
          if (option.value === '__manage__') {
            root.classList.remove('open');
            button.setAttribute('aria-expanded', 'false');
            openCategoryManager();
            return;
          }
          button.dataset.value = option.value;
          label.textContent = option.label;
          root.classList.remove('open');
          button.setAttribute('aria-expanded', 'false');
          onSelect(option.value);
        });
        menu.appendChild(menuButton);
      });
    };

    button.addEventListener('click', event => {
      event.stopPropagation();
      document.querySelectorAll('.category-select.open').forEach(openRoot => {
        if (openRoot !== root) openRoot.classList.remove('open');
      });
      const isOpen = root.classList.toggle('open');
      button.setAttribute('aria-expanded', String(isOpen));
    });

    document.addEventListener('click', event => {
      if (!root.contains(event.target)) {
        root.classList.remove('open');
        button.setAttribute('aria-expanded', 'false');
      }
    });

    render();
    return { root, button, label, menu, render };
  };

  const categoryOptions = () => state.categories
    .map(category => ({ value: category, label: category }))
    .concat([{ value: '__manage__', label: 'Manage types...' }]);

  const todayCategoryDropdown = setupDropdown(
    'todayCategorySelect',
    'todayCategoryButton',
    'todayCategoryLabel',
    'todayCategoryMenu',
    categoryOptions,
    () => {}
  );

  const longTermCategoryDropdown = setupDropdown(
    'ltCategorySelect',
    'ltCategoryButton',
    'ltCategoryLabel',
    'ltCategoryMenu',
    categoryOptions,
    () => {}
  );

  setupDropdown(
    'ltTimeframeSelect',
    'ltTimeframeButton',
    'ltTimeframeLabel',
    'ltTimeframeMenu',
    () => ['Q1 2027', 'Feb 2027', 'Mar 2027', 'Later'].map(value => ({ value, label: value })),
    () => {}
  );

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      document.querySelectorAll('.category-select.open').forEach(root => root.classList.remove('open'));
      closeWrapUp();
      closeCategoryManager();
    }
  });

  const categoryManagerOverlay = document.getElementById('categoryManagerOverlay');
  const categoryManagerList = document.getElementById('categoryManagerList');
  const categoryManagerInput = document.getElementById('categoryManagerInput');

  const renderCategoryManager = () => {
    categoryManagerList.innerHTML = '';

    state.categories.forEach(category => {
      const row = document.createElement('div');
      row.className = 'category-manager-row';

      const name = document.createElement('span');
      name.className = 'category-manager-name';
      name.textContent = category;

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'category-manager-remove';
      remove.textContent = 'Delete';
      remove.setAttribute('aria-label', `Delete ${category} task type`);
      remove.addEventListener('click', () => {
        if (state.categories.length <= 1) {
          showToast('Keep at least one task type');
          return;
        }

        const fallback = state.categories.find(item => item !== category);
        state.tasks.forEach(task => {
          if (task.category === category) task.category = fallback;
        });
        state.longTerm.forEach(task => {
          if (task.category === category) task.category = fallback;
        });
        state.categories = state.categories.filter(item => item !== category);

        if (!state.categories.includes(document.getElementById('todayCategoryButton').dataset.value)) {
          document.getElementById('todayCategoryButton').dataset.value = fallback;
          document.getElementById('todayCategoryLabel').textContent = fallback;
        }
        if (!state.categories.includes(document.getElementById('ltCategoryButton').dataset.value)) {
          document.getElementById('ltCategoryButton').dataset.value = fallback;
          document.getElementById('ltCategoryLabel').textContent = fallback;
        }

        saveState();
        todayCategoryDropdown.render();
        longTermCategoryDropdown.render();
        renderCategoryManager();
        renderAll();
        showToast(`${category} removed`);
      });

      row.append(name, remove);
      categoryManagerList.appendChild(row);
    });
  };

  const openCategoryManager = () => {
    renderCategoryManager();
    categoryManagerOverlay.classList.add('open');
    categoryManagerOverlay.setAttribute('aria-hidden', 'false');
    categoryManagerInput.focus();
  };

  const closeCategoryManager = () => {
    categoryManagerOverlay.classList.remove('open');
    categoryManagerOverlay.setAttribute('aria-hidden', 'true');
  };

  document.getElementById('categoryManagerClose').addEventListener('click', closeCategoryManager);
  categoryManagerOverlay.addEventListener('click', event => {
    if (event.target === categoryManagerOverlay) closeCategoryManager();
  });

  document.getElementById('categoryManagerAddForm').addEventListener('submit', event => {
    event.preventDefault();
    const name = normalizeCategoryName(categoryManagerInput.value);
    if (!name) return;

    const alreadyExists = state.categories.some(category => category.toLowerCase() === name.toLowerCase());
    if (alreadyExists) {
      showToast('That task type already exists');
      return;
    }

    state.categories.push(name);
    categoryManagerInput.value = '';
    saveState();
    todayCategoryDropdown.render();
    longTermCategoryDropdown.render();
    renderCategoryManager();
  });

  const renderWrapUpList = () => {
    const list = document.getElementById('wrapUpList');
    list.innerHTML = '';

    const pendingTasks = state.tasks.filter(task =>
      !task.done
      && isVisibleToday(task)
      && task.scheduledDate === getDateKey()
    );
    if (!pendingTasks.length) {
      const empty = document.createElement('div');
      empty.className = 'wrap-up-empty';
      empty.textContent = 'Everything is complete for today.';
      list.appendChild(empty);
      return;
    }

    pendingTasks.forEach(task => {
      const row = document.createElement('div');
      row.className = 'wrap-up-row';

      const title = document.createElement('span');
      title.className = 'wrap-up-task-title';
      title.textContent = task.title;

      const actions = document.createElement('div');
      actions.className = 'wrap-up-actions';

      const tomorrowButton = document.createElement('button');
      tomorrowButton.type = 'button';
      tomorrowButton.className = 'wrap-up-action';
      tomorrowButton.textContent = 'Tomorrow';
      tomorrowButton.addEventListener('click', () => {
        task.scheduledDate = getTomorrowDateKey();
        task.date = getShortDate(getDateFromKey(task.scheduledDate));
        saveState();
        renderAll();
        renderWrapUpList();
        showToast('Task scheduled for tomorrow');
      });

      const longTermButton = document.createElement('button');
      longTermButton.type = 'button';
      longTermButton.className = 'wrap-up-action';
      longTermButton.textContent = 'Long-Term';
      longTermButton.addEventListener('click', () => {
        state.tasks = state.tasks.filter(item => item.id !== task.id);
        state.longTerm.unshift({
          id: uid(),
          title: task.title,
          category: task.category,
          timeframe: 'Later',
          done: false
        });
        saveState();
        renderAll();
        renderWrapUpList();
        showToast('Moved to Long-Term Tasks');
      });

      const dropButton = document.createElement('button');
      dropButton.type = 'button';
      dropButton.className = 'wrap-up-action wrap-up-drop';
      dropButton.textContent = 'Drop';
      dropButton.addEventListener('click', () => {
        const snapshot = cloneSnap();
        state.tasks = state.tasks.filter(item => item.id !== task.id);
        saveState();
        renderAll();
        renderWrapUpList();
        showToast('Task dropped', () => restoreSnap(snapshot));
      });

      actions.append(tomorrowButton, longTermButton, dropButton);
      row.append(title, actions);
      list.appendChild(row);
    });
  };

  const wrapUpOverlay = document.getElementById('wrapUpOverlay');

  const openWrapUp = () => {
    renderWrapUpList();
    wrapUpOverlay.classList.add('open');
    wrapUpOverlay.setAttribute('aria-hidden', 'false');
  };

  const closeWrapUp = () => {
    wrapUpOverlay.classList.remove('open');
    wrapUpOverlay.setAttribute('aria-hidden', 'true');
  };

  document.getElementById('wrapUpBtn').addEventListener('click', openWrapUp);
  document.getElementById('wrapUpClose').addEventListener('click', closeWrapUp);
  wrapUpOverlay.addEventListener('click', event => {
    if (event.target === wrapUpOverlay) closeWrapUp();
  });

  window.setInterval(() => renderTodayList(), 15 * 60 * 1000);

  document.getElementById('deleteCompletedBtn').addEventListener('click', () => {
    if (!state.tasks.some(task => task.done)) return showToast('No completed tasks to delete');
    const snapshot = cloneSnap();
    state.tasks = state.tasks.filter(task => !task.done);
    saveState();
    renderAll();
    showToast('Completed tasks deleted', () => restoreSnap(snapshot));
  });

  document.getElementById('deletePendingBtn').addEventListener('click', () => {
    if (!state.tasks.some(task => !task.done)) return showToast('No pending tasks to delete');
    const snapshot = cloneSnap();
    state.tasks = state.tasks.filter(task => task.done);
    saveState();
    renderAll();
    showToast('Pending tasks deleted', () => restoreSnap(snapshot));
  });

  document.getElementById('deleteAllBtn').addEventListener('click', () => {
    if (!state.tasks.length) return showToast('No tasks to delete');
    const snapshot = cloneSnap();
    state.tasks = [];
    saveState();
    renderAll();
    showToast('All tasks deleted', () => restoreSnap(snapshot));
  });

  document.getElementById('ltAddForm').addEventListener('submit', event => {
    event.preventDefault();
    const input = document.getElementById('ltInput');
    const title = input.value.trim();
    if (!title) return;

    state.longTerm.unshift({
      id: uid(),
      title,
      category: document.getElementById('ltCategoryButton').dataset.value,
      timeframe: document.getElementById('ltTimeframeButton').dataset.value,
      done: false
    });
    input.value = '';
    saveState();
    renderLongTermList();
  });

  document.querySelectorAll('[data-lt-filter]').forEach(button => {
    button.addEventListener('click', () => {
      ltFilter = button.dataset.ltFilter;
      document.querySelectorAll('[data-lt-filter]').forEach(filterButton => filterButton.classList.toggle('active', filterButton === button));
      renderLongTermList();
    });
  });

  const renderLongTermList = () => {
    const list = document.getElementById('longTermList');
    list.innerHTML = '';

    let items = state.longTerm;
    if (ltFilter === 'Q1') items = items.filter(item => isQ1Timeframe(item.timeframe));
    if (ltFilter === 'Later') items = items.filter(item => !isQ1Timeframe(item.timeframe));

    if (!items.length) {
      const empty = document.createElement('li');
      empty.className = 'empty-state';
      empty.textContent = `No ${ltFilter === 'all' ? '' : ltFilter + ' '}long-term tasks yet.`;
      list.appendChild(empty);
      return;
    }

    items.forEach(item => {
      const li = document.createElement('li');
      li.className = `task-item${item.done ? ' completed' : ''}`;
      li.dataset.cat = item.category;

      const checkbox = document.createElement('button');
      checkbox.type = 'button';
      checkbox.className = `checkbox-btn${item.done ? ' checked' : ''}`;
      checkbox.innerHTML = SVG_CHECK;
      checkbox.setAttribute('aria-label', `Mark "${item.title}" as ${item.done ? 'pending' : 'completed'}`);
      checkbox.addEventListener('click', () => {
        item.done = !item.done;
        state.lifetimeConquered = Math.max(0, state.lifetimeConquered + (item.done ? 1 : -1));
        saveState();
        renderAll();
      });

      const body = document.createElement('div');
      body.className = 'task-body';

      const title = document.createElement('span');
      title.className = 'task-title';
      title.textContent = item.title;
      title.title = 'Double-click to edit';
      title.addEventListener('dblclick', () => startInlineEdit(title, item.title, value => {
        item.title = value;
        saveState();
        renderLongTermList();
      }));

      const meta = document.createElement('div');
      meta.className = 'task-meta';
      meta.innerHTML = `<span class="cat-pill ${getCategoryClass(item.category)}">${item.category}</span><span class="task-date">· ${item.timeframe}</span>`;
      body.append(title, meta);

      const actions = document.createElement('div');
      actions.className = 'task-actions';

      const editButton = document.createElement('button');
      editButton.type = 'button';
      editButton.className = 'edit-btn';
      editButton.title = 'Edit task';
      editButton.setAttribute('aria-label', `Edit "${item.title}"`);
      editButton.innerHTML = SVG_EDIT;
      editButton.addEventListener('click', () => startInlineEdit(title, item.title, value => {
        item.title = value;
        saveState();
        renderLongTermList();
      }));

      const moveButton = document.createElement('button');
      moveButton.type = 'button';
      moveButton.className = 'move-btn';
      moveButton.textContent = '→ Today';
      moveButton.addEventListener('click', () => {
        const snapshot = cloneSnap();
        state.longTerm = state.longTerm.filter(task => task.id !== item.id);
        state.tasks.unshift({
          id: uid(),
          title: item.title,
          category: item.category,
          date: getShortDate(),
          scheduledDate: getDateKey(),
          done: item.done
        });
        saveState();
        renderAll();
        showToast("Moved to Today's Tasks", () => restoreSnap(snapshot));
      });

      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'del-btn';
      deleteButton.title = 'Delete long-term task';
      deleteButton.innerHTML = SVG_CLOSE;
      deleteButton.addEventListener('click', () => {
        const snapshot = cloneSnap();
        state.longTerm = state.longTerm.filter(task => task.id !== item.id);
        saveState();
        renderAll();
        showToast('Long-term task deleted', () => restoreSnap(snapshot));
      });

      actions.append(editButton, moveButton, deleteButton);
      li.append(checkbox, body, actions);
      list.appendChild(li);
    });
  };

  document.getElementById('resetHabitsBtn').addEventListener('click', () => {
    const button = document.getElementById('resetHabitsBtn');
    button.classList.remove('spin');
    void button.offsetWidth;
    button.classList.add('spin');
    state.habits.forEach(habit => { habit.done = false; });
    saveState();
    renderHabits();
    showToast('Daily routine reset');
  });

  document.getElementById('habitAddForm').addEventListener('submit', event => {
    event.preventDefault();
    const input = document.getElementById('habitInput');
    const name = input.value.trim();
    if (!name) return;
    state.habits.push({ id: uid(), name, done: false });
    input.value = '';
    saveState();
    renderHabits();
  });

  const renderHabits = () => {
    const list = document.getElementById('habitList');
    list.innerHTML = '';

    state.habits.forEach(habit => {
      const li = document.createElement('li');
      li.className = `habit-item${habit.done ? ' done' : ''}`;

      const checkbox = document.createElement('button');
      checkbox.type = 'button';
      checkbox.className = `checkbox-btn${habit.done ? ' checked' : ''}`;
      checkbox.innerHTML = SVG_CHECK;
      checkbox.addEventListener('click', () => {
        habit.done = !habit.done;
        saveState();
        renderHabits();
      });

      const label = document.createElement('span');
      label.className = 'habit-label';
      label.textContent = habit.name;
      label.title = 'Double-click to edit';
      label.addEventListener('dblclick', () => startInlineEdit(label, habit.name, value => {
        habit.name = value;
        saveState();
        renderHabits();
      }));

      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'del-btn';
      deleteButton.title = 'Remove habit';
      deleteButton.innerHTML = SVG_CLOSE;
      deleteButton.addEventListener('click', () => {
        const snapshot = cloneSnap();
        state.habits = state.habits.filter(item => item.id !== habit.id);
        saveState();
        renderHabits();
        showToast('Habit removed', () => restoreSnap(snapshot));
      });

      li.append(checkbox, label, deleteButton);
      list.appendChild(li);
    });
  };

  const scratchpad = document.getElementById('scratchpadInput');
  scratchpad.value = state.scratchpad || '';
  scratchpad.addEventListener('input', () => {
    state.scratchpad = scratchpad.value;
    saveState();
  });

  const renderAll = () => {
    renderHeaderAndStats();
    renderQuote();
    renderTodayList();
    renderLongTermList();
    renderHabits();
  };

  applyTheme();
  renderAll();
})();
