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

  function getShortDate() {
    return new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function isQ1Timeframe(tf) {
    return ['Q1 2027', 'Jan 2027', 'Feb 2027', 'Mar 2027'].includes(tf);
  }

  function defaultState() {
    const today = getShortDate();
    return {
      theme: 'light',
      quoteIndex: 0,
      lifetimeConquered: 0,
      scratchpad: '',
      tasks: [
        { id: uid(), title: 'task example 4', category: 'Project', date: today, done: false },
        { id: uid(), title: 'task example 3', category: 'Learning', date: today, done: false },
        { id: uid(), title: 'task example 2', category: 'Startup', date: today, done: false },
        { id: uid(), title: 'task example', category: 'Personal', date: today, done: false }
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
  }

  let state = loadState();
  let todayFilter = 'all';
  let ltFilter = 'all';
  let toastTimer = null;
  let undoCallback = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return defaultState();
      return Object.assign(defaultState(), parsed);
    } catch {
      return defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* ignore quota errors */
    }
  }

  function cloneSnap() {
    return JSON.parse(JSON.stringify({
      tasks: state.tasks,
      longTerm: state.longTerm,
      habits: state.habits,
      lifetimeConquered: state.lifetimeConquered
    }));
  }

  function restoreSnap(snap) {
    state.tasks = snap.tasks;
    state.longTerm = snap.longTerm;
    state.habits = snap.habits;
    state.lifetimeConquered = snap.lifetimeConquered;
    saveState();
    renderAll();
  }

  function showToast(message, onUndo) {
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
  }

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

  function renderHeaderAndStats() {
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
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    const icon = document.getElementById('themeIcon');
    if (state.theme === 'dark') {
      icon.innerHTML = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>';
    } else {
      icon.innerHTML = '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
    }
  }

  document.getElementById('themeToggle').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    saveState();
  });

  function renderQuote() {
    const quote = QUOTES[state.quoteIndex % QUOTES.length];
    document.getElementById('inspQuoteText').textContent = quote.text;
    document.getElementById('inspAuthorText').textContent = `— ${quote.author}`;
  }

  document.getElementById('inspirationCard').addEventListener('click', () => {
    state.quoteIndex = (state.quoteIndex + 1) % QUOTES.length;
    saveState();
    renderQuote();
  });

  function startInlineEdit(element, initialValue, onSave) {
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'inline-edit';
    input.value = initialValue;
    element.replaceWith(input);
    input.focus();
    input.select();

    let finished = false;
    const finish = save => {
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
  }

  document.getElementById('todayAddForm').addEventListener('submit', event => {
    event.preventDefault();
    const input = document.getElementById('todayInput');
    const title = input.value.trim();
    if (!title) return;

    state.tasks.unshift({
      id: uid(),
      title,
      category: document.getElementById('todayCategory').value,
      date: getShortDate(),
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

  function renderTodayList() {
    const list = document.getElementById('todayList');
    list.innerHTML = '';

    let items = state.tasks;
    if (todayFilter === 'pending') items = items.filter(task => !task.done);
    if (todayFilter === 'completed') items = items.filter(task => task.done);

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
      li.className = `task-item${task.done ? ' completed' : ''}`;
      li.dataset.cat = task.category;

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
      meta.innerHTML = `<span class="cat-pill ${task.category}">${task.category}</span><span class="task-date">${task.date}</span>`;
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

      actions.append(editButton, moveButton, deleteButton);
      li.append(checkbox, body, actions);
      list.appendChild(li);
    });
  }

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
      category: document.getElementById('ltCategory').value,
      timeframe: document.getElementById('ltTimeframe').value,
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

  function renderLongTermList() {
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
      meta.innerHTML = `<span class="cat-pill ${item.category}">${item.category}</span><span class="task-date">· ${item.timeframe}</span>`;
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
  }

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

  function renderHabits() {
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
  }

  const scratchpad = document.getElementById('scratchpadInput');
  scratchpad.value = state.scratchpad || '';
  scratchpad.addEventListener('input', () => {
    state.scratchpad = scratchpad.value;
    saveState();
  });

  function renderAll() {
    renderHeaderAndStats();
    renderQuote();
    renderTodayList();
    renderLongTermList();
    renderHabits();
  }

  applyTheme();
  renderAll();
})();
