import {
    ArrowUp,
    Award,
    ChevronDown,
    ClipboardList,
    Moon,
    NotebookPen,
    PartyPopper,
    Pencil,
    Plus,
    Repeat,
    Sun,
    Trash2,
    createIcons,
} from 'lucide';

const iconSet = {
    ArrowUp,
    Award,
    ChevronDown,
    ClipboardList,
    Moon,
    NotebookPen,
    PartyPopper,
    Pencil,
    Plus,
    Repeat,
    Sun,
    Trash2,
};

const refreshIcons = () => createIcons({ icons: iconSet });

document.addEventListener('DOMContentLoaded', () => {
    refreshIcons();
    
    // --- State Management ---
    let tasks = JSON.parse(localStorage.getItem('smart-todo-tasks')) || [];
    let routines = JSON.parse(localStorage.getItem('smart-todo-routines')) || ['Read Book', 'Meditate 10 min', 'Exercise'];
    let routineStatus = JSON.parse(localStorage.getItem('smart-todo-routine-status')) || { date: null, completed: [] };
    let points = JSON.parse(localStorage.getItem('smart-todo-points')) || 0;
    let currentFilter = 'all';
    let notesTimeout;
    let wasAllCompleted = false;

    // --- DOM Selectors ---
    const greetingEl = document.getElementById('greeting');
    const dateEl = document.getElementById('current-date');
    const progressCircle = document.getElementById('progress-circle');
    const progressText = document.getElementById('progress-text');
    const lifetimeCompletedEl = document.getElementById('lifetime-completed-tasks');
    
    const taskList = document.getElementById('task-list');
    const addTaskForm = document.getElementById('add-task-form');
    const taskInput = document.getElementById('task-input');
    const emptyState = document.getElementById('empty-state');
    const emptyStartMessage = document.getElementById('empty-start-message');
    const emptyCelebrateMessage = document.getElementById('empty-celebrate-message');

    const routineList = document.getElementById('routine-list');
    const addRoutineForm = document.getElementById('add-routine-form');
    const routineInput = document.getElementById('routine-input');

    const quoteTextEl = document.getElementById('quote-text');
    const quoteAuthorEl = document.getElementById('quote-author');
    
    const totalTasksEl = document.getElementById('total-tasks');
    const pendingTasksEl = document.getElementById('pending-tasks');
    const completedTasksEl = document.getElementById('completed-tasks');
    
    const themeToggle = document.getElementById('theme-toggle');
    const themeIconLight = document.getElementById('theme-icon-light');
    const themeIconDark = document.getElementById('theme-icon-dark');
    
    const categoryDropdownBtn = document.getElementById('category-dropdown-btn');
    const categoryOptions = document.getElementById('category-options');

    const quotes = [
        { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
        { text: "Well begun is half done.", author: "Aristotle" },
        { text: "Everything you can imagine is real.", author: "Pablo Picasso" },
        { text: "The only way to do great work is to love what you do.", author: "Steve Jobs" },
        { text: "The future belongs to those who believe in the beauty of their dreams.", author: "Eleanor Roosevelt" },
        { text: "Do not watch the clock. Do what it does. Keep going.", author: "Sam Levenson" }
    ];

    // --- Core Functions ---
    const saveTasks = () => localStorage.setItem('smart-todo-tasks', JSON.stringify(tasks));
    const saveRoutines = () => localStorage.setItem('smart-todo-routines', JSON.stringify(routines));
    const saveRoutineStatus = () => localStorage.setItem('smart-todo-routine-status', JSON.stringify(routineStatus));
    const saveRewards = () => {
        localStorage.setItem('smart-todo-points', JSON.stringify(points));
    };

    const getToday = () => new Date().toISOString().split('T')[0];

    const checkNewDay = () => {
        const today = getToday();
        if (routineStatus.date !== today) {
            routineStatus.date = today;
            routineStatus.completed = [];
            saveRoutineStatus();
        }
    };
    
    // --- Render Functions ---
    const renderTasks = () => {
        tasks.sort((a, b) => a.completed - b.completed);
         const filteredTasks = tasks.filter(task => {
            if (currentFilter === 'pending') return !task.completed;
            if (currentFilter === 'completed') return task.completed;
            return true;
        });
        taskList.innerHTML = '';
        if (filteredTasks.length === 0) {
             emptyState.classList.remove('hidden');
             taskList.classList.add('hidden');
            if (tasks.length > 0) {
                emptyStartMessage.classList.add('hidden');
                emptyCelebrateMessage.classList.remove('hidden');
            } else {
                emptyStartMessage.classList.remove('hidden');
                emptyCelebrateMessage.classList.add('hidden');
            }
        } else {
             emptyState.classList.add('hidden');
             taskList.classList.remove('hidden');
            filteredTasks.forEach((task, index) => {
                const li = document.createElement('li');
                const categoryStyles = getCategoryStyles(task.category);
                const formattedDate = new Date(task.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                const capitalizedCategory = task.category.charAt(0).toUpperCase() + task.category.slice(1);
                li.className = `task-item flex items-center card-panel p-3 rounded-lg ${categoryStyles.border} ${task.completed ? 'completed' : ''}`;
                li.dataset.id = task.id;
                li.style.animationDelay = `${index * 50}ms`;
                li.innerHTML = `
                    <input type="checkbox" ${task.completed ? 'checked' : ''} class="custom-checkbox mr-4 shrink-0">
                    <div class="grow">
                        <p class="leading-snug">${task.text}</p>
                        <div class="flex items-center mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                            <span class="text-xs font-medium mr-2 px-2.5 py-0.5 rounded-full ${categoryStyles.badge}">${capitalizedCategory}</span>
                            <span>${formattedDate}</span>
                        </div>
                    </div>
                    <div class="task-actions space-x-1 ml-2 shrink-0">
                        <button class="edit-btn p-2 text-zinc-400 hover:text-yellow-500 rounded-full transition-colors"><i data-lucide="pencil" class="w-4 h-4"></i></button>
                        <button class="delete-btn p-2 text-zinc-400 hover:text-red-500 rounded-full transition-colors"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
                    </div>`;
                taskList.appendChild(li);
            });
        }
        refreshIcons();
        updateStats();
    };

    const renderRoutines = () => {
        routineList.innerHTML = '';
        routines.forEach((routineText, index) => {
            const isCompleted = routineStatus.completed.includes(routineText);
            const li = document.createElement('li');
            li.className = `routine-item flex items-center bg-zinc-50 dark:bg-zinc-800 p-2 rounded-lg ${isCompleted ? 'completed' : ''}`;
            li.dataset.text = routineText;
            li.style.animationDelay = `${index * 50}ms`;
            li.innerHTML = `
                <input type="checkbox" ${isCompleted ? 'checked' : ''} class="custom-checkbox mr-3 shrink-0">
                <span class="leading-snug text-sm grow">${routineText}</span>
                <div class="routine-actions space-x-1 ml-2 shrink-0">
                    <button class="delete-routine-btn p-1 text-zinc-400 hover:text-red-500 rounded-full transition-colors">
                        <i data-lucide="trash-2" class="w-4 h-4"></i>
                    </button>
                </div>
            `;
            routineList.appendChild(li);
        });
        refreshIcons();
    };

    const updateStats = () => {
        const total = tasks.length;
        const completedCount = tasks.filter(task => task.completed).length;
        const percent = total > 0 ? (completedCount / total) * 100 : 0;
        
        totalTasksEl.textContent = total;
        pendingTasksEl.textContent = total - completedCount;
        completedTasksEl.textContent = completedCount;

        const radius = progressCircle.r.baseVal.value;
        const circumference = radius * 2 * Math.PI;
        progressCircle.style.strokeDasharray = `${circumference} ${circumference}`;
                progressCircle.style.strokeDashoffset = circumference - (percent / 100) * circumference;
                progressText.textContent = `${Math.round(percent)}%`;

                // Update new combined reward panel
                lifetimeCompletedEl.textContent = points; // "Tasks Conquered" is the same as total points

                const isAllCompletedNow = total > 0 && completedCount === total;
                wasAllCompleted = isAllCompletedNow;
            };    const getCategoryStyles = (category) => {
         const styles = {
            personal: { badge: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-300', border: 'border-l-indigo-500' },
            startup: { badge: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300', border: 'border-l-purple-500' },
            learning: { badge: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300', border: 'border-l-yellow-500' },
            goals: { badge: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300', border: 'border-l-red-500' },
            default: { badge: 'bg-zinc-100 text-zinc-800 dark:bg-zinc-600 dark:text-zinc-300', border: 'border-l-zinc-500' }
        };
        return styles[category] || styles.default;
    };

    const showPointAnimation = (element) => {
        const rect = element.getBoundingClientRect();
        const pointEl = document.createElement('span');
        pointEl.textContent = '+1 ✨';
        pointEl.className = 'point-animation';
        pointEl.style.left = `${rect.left + 10}px`;
        pointEl.style.top = `${rect.top - 10}px`;
        document.body.appendChild(pointEl);
        setTimeout(() => pointEl.remove(), 1000);
    };

    // --- Task & Routine Handlers ---
    const toggleTaskComplete = (id, checkboxEl) => {
        const task = tasks.find(t => t.id === id);
        if (!task) return;

                if (!task.completed) {
                    points++;
                    showPointAnimation(checkboxEl);
                    saveRewards();
                }        task.completed = !task.completed;
        saveTasks();
        renderTasks();
    };

    const addTask = (text, category) => {
        tasks.unshift({
            id: Date.now(), text, category,
            completed: false, createdAt: new Date().toISOString()
        });
        saveTasks();
        renderTasks();
    };

    const deleteTask = (id) => {
        tasks = tasks.filter(t => t.id !== id);
        saveTasks();
        renderTasks();
    };
    
    const editTask = (id, li) => {
        const task = tasks.find(t => t.id === id);
        const p = li.querySelector('p');
        const originalText = task.text;
        
        const input = document.createElement('input');
        input.type = 'text';
        input.value = originalText;
        input.className = 'w-full bg-zinc-100 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-500 rounded p-1 focus:ring-1 focus:ring-primary-500 focus:outline-none';
        
        li.classList.add('editing');
        p.replaceWith(input);
        input.focus();
        input.select();

        const saveEdit = () => {
            const newText = input.value.trim();
            task.text = (newText && newText !== originalText) ? newText : originalText;
            saveTasks();
            renderTasks(); 
        };

        input.addEventListener('blur', saveEdit);
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') input.blur();
            if (e.key === 'Escape') {
                input.value = originalText;
                input.blur();
            }
        });
    };

    const addRoutine = (text) => {
        if (routines.includes(text)) return;
        routines.push(text);
        saveRoutines();
        renderRoutines();
    };

    const deleteRoutine = (text) => {
        routines = routines.filter(r => r !== text);
        routineStatus.completed = routineStatus.completed.filter(r => r !== text);
        saveRoutines();
        saveRoutineStatus();
        renderRoutines();
    };
    
    const toggleRoutineComplete = (text, checkboxEl) => {
        const index = routineStatus.completed.indexOf(text);
        if (index > -1) {
            routineStatus.completed.splice(index, 1);
        } else {
            routineStatus.completed.push(text);
            points++;
            showPointAnimation(checkboxEl);
            saveRewards();
        }
        saveRoutineStatus();
        renderRoutines();
        updateStats();
    };

    // --- Event Listeners ---
    addTaskForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const taskText = taskInput.value.trim();
        const category = document.getElementById('category-dropdown-btn').dataset.value;
        if (taskText) {
            addTask(taskText, category);
            taskInput.value = '';
        }
    });

    taskList.addEventListener('click', (e) => {
        const li = e.target.closest('li.task-item');
        if (!li) return;
        const id = Number(li.dataset.id);

        if (e.target.type === 'checkbox') {
            toggleTaskComplete(id, e.target);
        } else if (e.target.closest('.delete-btn')) {
            li.style.animation = 'none';
            setTimeout(() => {
                li.style.transform = 'translateX(100%)';
                li.style.opacity = '0';
            }, 10);
            setTimeout(() => deleteTask(id), 300);
        } else if (e.target.closest('.edit-btn')) {
            editTask(id, li);
        }
    });

    addRoutineForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const routineText = routineInput.value.trim();
        if (routineText) {
            addRoutine(routineText);
            routineInput.value = '';
        }
    });
    
    routineList.addEventListener('click', (e) => {
        const li = e.target.closest('li.routine-item');
        if (!li) return;
        const { text } = li.dataset;

        if (e.target.type === 'checkbox') {
            toggleRoutineComplete(text, e.target);
        } else if (e.target.closest('.delete-routine-btn')) {
            li.style.animation = 'none';
            setTimeout(() => {
                li.style.transform = 'translateX(100%)';
                li.style.opacity = '0';
            }, 10);
            setTimeout(() => deleteRoutine(text), 300);
        }
    });
    
     document.querySelectorAll('.filter-btn').forEach(button => {
        button.addEventListener('click', (e) => {
            document.querySelector('.filter-btn.bg-primary-500').classList.remove('bg-primary-500', 'text-white');
            e.target.classList.add('bg-primary-500', 'text-white');
            currentFilter = e.target.dataset.filter;
            renderTasks();
        });
    });

     themeToggle.addEventListener('click', () => {
        const isDark = document.documentElement.classList.toggle('dark');
        localStorage.theme = isDark ? 'dark' : 'light';
        updateThemeToggleIcons(isDark);
    });

    function updateThemeToggleIcons(isDark) {
        themeIconLight.classList.toggle('hidden', isDark);
        themeIconDark.classList.toggle('hidden', !isDark);
    }
    
    const notesTextarea = document.getElementById('notes');
    notesTextarea.addEventListener('input', () => {
         clearTimeout(notesTimeout);
         notesTimeout = setTimeout(() => {
             localStorage.setItem('smart-todo-notes', notesTextarea.value);
             document.getElementById('notes-saved-indicator').classList.remove('opacity-0');
             setTimeout(() => document.getElementById('notes-saved-indicator').classList.add('opacity-0'), 1500);
         }, 500);
    });

     document.getElementById('delete-completed-btn').addEventListener('click', () => {
         tasks = tasks.filter(t => !t.completed);
         saveTasks();
         renderTasks();
     });
     document.getElementById('delete-pending-btn').addEventListener('click', () => {
         tasks = tasks.filter(t => t.completed);
         saveTasks();
         renderTasks();
     });
     document.getElementById('delete-all-btn').addEventListener('click', () => {
         tasks = [];
         saveTasks();
         renderTasks();
     });
     
     // Toggle dropdown and add/remove class so CSS can rotate the icon
     categoryDropdownBtn.addEventListener('click', (e) => {
         e.stopPropagation();
         const isHidden = categoryOptions.classList.toggle('hidden');
         // when options are visible (hidden === false), add the class to rotate the chevron
         categoryDropdownBtn.classList.toggle('dropdown-open', !isHidden);
     });

     categoryOptions.addEventListener('click', (e) => {
         if (e.target.tagName === 'LI') {
             document.getElementById('selected-category-text').textContent = e.target.textContent;
             categoryDropdownBtn.dataset.value = e.target.dataset.value;
             categoryOptions.classList.add('hidden');
             categoryDropdownBtn.classList.remove('dropdown-open');
         }
     });

     // Close dropdown when clicking outside and remove the open class
     window.addEventListener('click', (e) => {
         const dropdownRoot = document.getElementById('custom-category-dropdown');
         if (!dropdownRoot.contains(e.target)) {
             categoryOptions.classList.add('hidden');
             categoryDropdownBtn.classList.remove('dropdown-open');
         }
     });

    // --- Initial Load ---
    const initializeApp = () => {
        greetingEl.textContent = new Date().getHours() < 12 ? "Good morning!" : new Date().getHours() < 18 ? "Good afternoon!" : "Good evening!";
        dateEl.textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        
        const isDark = localStorage.theme === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches);
        document.documentElement.classList.toggle('dark', isDark);
        updateThemeToggleIcons(isDark);

        notesTextarea.value = localStorage.getItem('smart-todo-notes') || '';
        
        const { text, author } = quotes[Math.floor(Math.random() * quotes.length)];
        quoteTextEl.textContent = text;
        quoteAuthorEl.textContent = `— ${author}`;

        checkNewDay();
        renderTasks();
        renderRoutines();
    };

    initializeApp();
});
