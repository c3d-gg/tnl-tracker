import React, { useState, useEffect } from 'react';

// --- DATA ---
// NOTE: `id` values are persistence keys (completion state is stored by id in IndexedDB).
// Never renumber or reuse ids — add new tasks with new ids only. See README "Data safety".
const checklistData = [
  { id: 1, title: "Amitoi Expeditions", frequency: "daily", category: "General", description: "Set out 3 teams of Amitois. Target farm locations that give materials you need.", exp: 10 },
  { id: 2, title: "Sundries Merchant", frequency: "daily", category: "Merchants", description: "Buy the daily limit of Ruins Phantom Stones and Allied Resistance Forces Contract Scrolls.", exp: 10 },
  { id: 3, title: "Nix Contract Scrolls", frequency: "daily", category: "Contracts", description: "Complete 2 tasks daily to get 10,000 Flame Purification Points.", exp: 20 },
  { id: 4, title: "Nix PvP / PvE Contracts", frequency: "daily", category: "Contracts", description: "Complete 10 per day (or 5 with Da Vinci's Favor).", exp: 20 },
  { id: 5, title: "Abyss Token Burn", frequency: "daily", category: "General", description: "Group up to farm monsters and spend your Abyssal tokens using buff food.", exp: 15 },
  { id: 6, title: "Ruins Phantom Stones", frequency: "daily", category: "Events", description: "Participate in the 15-minute Tamar Hollow PvPvE event.", exp: 15 },
  { id: 7, title: "Taedal's Tower", frequency: "daily", category: "Events", description: "Beat bosses in secret dungeons for ores (hoard contracts and run back-to-back).", exp: 15 },
  { id: 15, title: "Epic & Elite Dungeons", frequency: "daily", category: "Dungeons", description: "Queue up to get dungeon currencies to open chests.", exp: 20 },

  // Weeklies
  { id: 8, title: "Contract Coin Merchant", frequency: "weekly", category: "Merchants", description: "Buy: Heroic Trait Unlock Stones, Fragments, Catalysts, and Seal Keys.", exp: 15 },
  { id: 9, title: "Honor Coin Merchant", frequency: "weekly", category: "Merchants", description: "Purchase Runes to level up. DO NOT buy Cinders here.", exp: 15 },
  { id: 10, title: "Guild Merchant (Vienta)", frequency: "weekly", category: "Merchants", description: "Buy your weekly Conversion Stones.", exp: 15 },
  { id: 11, title: "Resistance Merchant", frequency: "weekly", category: "Merchants", description: "Buy Brilliant Skill Books and Inheritance Stones using special medals.", exp: 15 },
  { id: 12, title: "Raid Merchant", frequency: "weekly", category: "Merchants", description: "Buy the Trait Pouch (5% chance for high value traits) and Chaos Prisms.", exp: 15 },
  { id: 13, title: "Normal & Hard Raids", frequency: "weekly", category: "Dungeons", description: "Defeat Kalanthia for heroic item drops, trait packs, and entropy shards.", exp: 50 },
  { id: 14, title: "Dimensional Trials", frequency: "weekly", category: "Dungeons", description: "Complete at least 2 per week for points and new armor runes.", exp: 30 },
  { id: 16, title: "Solo Dungeons", frequency: "weekly", category: "Dungeons", description: "Complete 3 per week on Hard or Nightmare difficulty.", exp: 25 },
  { id: 17, title: "Gate of Infinity", frequency: "weekly", category: "Dungeons", description: "Complete 2 per week in Secret Dungeons.", exp: 25 }
];

const categories = ["All", "General", "Contracts", "Events", "Merchants", "Dungeons"];

// --- INDEXED DB HELPER ---
// WARNING: Do not rename DB_NAME and only ever bump DB_VERSION upward with additive,
// guarded upgrades. Changing either can orphan/wipe users' saved data. See README.
const DB_NAME = 'TLTrackerDB';
const DB_VERSION = 2; // Bumped version for weeklies

const initDB = () => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('dailyLogs')) {
        db.createObjectStore('dailyLogs', { keyPath: 'date' });
      }
      if (!db.objectStoreNames.contains('weeklyLogs')) {
        db.createObjectStore('weeklyLogs', { keyPath: 'week' });
      }
      if (!db.objectStoreNames.contains('userStats')) {
        db.createObjectStore('userStats', { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

const getDBData = async (storeName, key) => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const request = store.get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

const getAllDBData = async (storeName) => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

const putDBData = async (storeName, data) => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const request = store.put(data);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

// --- UTILS ---
const getTodayStr = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getYesterdayStr = (dateStr) => {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setDate(d.getDate() - 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getWeekStr = () => {
  const d = new Date();
  d.setHours(0,0,0,0);
  d.setDate(d.getDate() - (d.getDay() === 0 ? 6 : d.getDay() - 1)); // Snap to Monday
  return `W-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const calculateLevel = (exp) => {
  // Simple exp curve: Level = floor(sqrt(exp / 100)) + 1
  const level = Math.floor(Math.sqrt(exp / 100)) + 1;
  const currentLevelExpLimit = Math.pow(level, 2) * 100;
  const prevLevelExpLimit = Math.pow(level - 1, 2) * 100;
  const expIntoLevel = exp - prevLevelExpLimit;
  const expRequiredForNext = currentLevelExpLimit - prevLevelExpLimit;
  const progress = (expIntoLevel / expRequiredForNext) * 100;

  return { level, progress, expIntoLevel, expRequiredForNext };
};

// --- COMPONENTS ---

export default function App() {
  const [activeTab, setActiveTab] = useState('checklist'); // 'checklist' | 'calendar'
  const [frequencyTab, setFrequencyTab] = useState('daily'); // 'daily' | 'weekly'

  // State
  const [isLoaded, setIsLoaded] = useState(false);
  const [todayDate] = useState(getTodayStr());
  const [thisWeekStr] = useState(getWeekStr());
  const [checkedItems, setCheckedItems] = useState({});
  const [expandedItems, setExpandedItems] = useState({});
  const [activeCategory, setActiveCategory] = useState("All");
  const [isCategoryOpen, setIsCategoryOpen] = useState(false);
  const [history, setHistory] = useState([]);

  // Gamification State
  const [stats, setStats] = useState({ id: 'main', exp: 0, streak: 0, lastActive: null });
  const [showLevelUp, setShowLevelUp] = useState(false);

  // Initial Load
  useEffect(() => {
    const loadData = async () => {
      try {
        // Load Stats
        let savedStats = await getDBData('userStats', 'main');
        if (!savedStats) {
          savedStats = { id: 'main', exp: 0, streak: 0, lastActive: null };
          await putDBData('userStats', savedStats);
        }
        setStats(savedStats);

        // Load Today's Log
        const dailyTasksCount = checklistData.filter(i => i.frequency === 'daily').length;
        let todayLog = await getDBData('dailyLogs', todayDate);
        if (!todayLog) {
          todayLog = { date: todayDate, checkedItems: {}, totalTasks: dailyTasksCount };
          await putDBData('dailyLogs', todayLog);
        }

        // Load This Week's Log
        let weekLog = await getDBData('weeklyLogs', thisWeekStr);
        if (!weekLog) {
          weekLog = { week: thisWeekStr, checkedItems: {} };
          await putDBData('weeklyLogs', weekLog);
        }

        // Merge checked state for the UI
        setCheckedItems({ ...todayLog.checkedItems, ...weekLog.checkedItems });

        // Load History for Calendar
        const allLogs = await getAllDBData('dailyLogs');
        setHistory(allLogs);

        setIsLoaded(true);
      } catch (err) {
        console.error("Failed to load IndexedDB data", err);
      }
    };
    loadData();
  }, [todayDate, thisWeekStr]);

  // Handle Checking an Item
  const handleCheck = async (item) => {
    const isCurrentlyChecked = !!checkedItems[item.id];
    const newCheckedState = { ...checkedItems, [item.id]: !isCurrentlyChecked };

    // Optimistic UI Update
    setCheckedItems(newCheckedState);

    // Update DB
    if (item.frequency === 'weekly') {
      const weekliesOnly = {};
      checklistData.filter(i => i.frequency === 'weekly').forEach(i => {
        if (newCheckedState[i.id]) weekliesOnly[i.id] = true;
      });
      await putDBData('weeklyLogs', { week: thisWeekStr, checkedItems: weekliesOnly });
    } else {
      const dailiesOnly = {};
      checklistData.filter(i => i.frequency === 'daily').forEach(i => {
        if (newCheckedState[i.id]) dailiesOnly[i.id] = true;
      });
      const dailyTasksCount = checklistData.filter(i => i.frequency === 'daily').length;

      await putDBData('dailyLogs', {
        date: todayDate,
        checkedItems: dailiesOnly,
        totalTasks: dailyTasksCount
      });

      // Update History State (for calendar live update)
      setHistory(prev => {
        const exists = prev.find(h => h.date === todayDate);
        if (exists) {
          return prev.map(h => h.date === todayDate ? { ...h, checkedItems: dailiesOnly } : h);
        }
        return [...prev, { date: todayDate, checkedItems: dailiesOnly, totalTasks: dailyTasksCount }];
      });
    }

    // Gamification Logic
    let expChange = isCurrentlyChecked ? -item.exp : item.exp;
    let newExp = Math.max(0, stats.exp + expChange);

    let newStreak = stats.streak;
    let newLastActive = stats.lastActive;

    // Streak calculation (only if we are checking a box, not unchecking to 0)
    if (!isCurrentlyChecked) {
      if (stats.lastActive !== todayDate) {
        const yesterday = getYesterdayStr(todayDate);
        if (stats.lastActive === yesterday) {
          newStreak += 1; // Maintained streak
        } else {
          newStreak = 1; // Broken streak, reset to 1
        }
        newLastActive = todayDate;
      }
    }

    // Check Level Up
    const oldLevel = calculateLevel(stats.exp).level;
    const newLevelStats = calculateLevel(newExp);

    if (newLevelStats.level > oldLevel) {
      setShowLevelUp(true);
      setTimeout(() => setShowLevelUp(false), 3000);
    }

    const newStats = { id: 'main', exp: newExp, streak: newStreak, lastActive: newLastActive };
    setStats(newStats);
    await putDBData('userStats', newStats);
  };

  const toggleExpand = (id, e) => {
    if (e.target.closest('button.checkbox-btn')) return;
    setExpandedItems(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // Derived Data
  const levelData = calculateLevel(stats.exp);
  const frequencyData = checklistData.filter(item => item.frequency === frequencyTab);
  const filteredData = activeCategory === "All"
    ? frequencyData
    : frequencyData.filter(item => item.category === activeCategory);

  const currentFrequencyTasks = checklistData.filter(item => item.frequency === frequencyTab);
  const completedCurrent = currentFrequencyTasks.filter(item => checkedItems[item.id]).length;
  const progressPercent = Math.round((completedCurrent / currentFrequencyTasks.length) * 100) || 0;

  if (!isLoaded) return <div className="min-h-screen bg-slate-950 flex items-center justify-center text-indigo-400">Loading Tracker...</div>;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 font-sans sm:py-8 select-none">
      <div className="max-w-md mx-auto bg-slate-900 sm:rounded-3xl sm:shadow-2xl overflow-hidden min-h-screen sm:min-h-[850px] flex flex-col relative border-x border-slate-800 sm:border-y">

        {/* GAMIFICATION HEADER */}
        <header className="px-5 pt-8 pb-4 bg-gradient-to-b from-indigo-950/80 to-slate-900 border-b border-slate-800 relative overflow-hidden">
          {showLevelUp && (
            <div className="absolute inset-0 bg-yellow-500/20 z-10 flex items-center justify-center animate-pulse">
              <span className="text-2xl font-black text-yellow-300 drop-shadow-md">LEVEL UP!</span>
            </div>
          )}

          <div className="flex justify-between items-end mb-4">
            <div className="flex items-center gap-3">
              {/* Level Badge */}
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-yellow-400 to-amber-600 p-[2px] shadow-lg shadow-amber-900/20">
                <div className="w-full h-full bg-slate-900 rounded-[10px] flex flex-col items-center justify-center">
                  <span className="text-[10px] text-yellow-500 font-bold leading-none mb-0.5">LVL</span>
                  <span className="text-xl font-black text-amber-400 leading-none">{levelData.level}</span>
                </div>
              </div>
              <div>
                <h1 className="text-lg font-bold text-white leading-tight">Nix Tracker</h1>
                <p className="text-indigo-400 text-xs font-medium tracking-wide">Throne & Liberty</p>
              </div>
            </div>

            {/* Streak Badge */}
            <div className="flex flex-col items-end">
              <div className={`flex items-center gap-1 ${stats.streak > 0 ? 'text-orange-400' : 'text-slate-500'}`}>
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill={stats.streak > 0 ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"></path>
                </svg>
                <span className="font-bold text-sm">{stats.streak} {stats.streak === 1 ? 'Day' : 'Days'}</span>
              </div>
              <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Streak</span>
            </div>
          </div>

          {/* EXP Bar */}
          <div className="space-y-1 relative z-20">
            <div className="flex justify-between text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
              <span>EXP</span>
              <span>{Math.floor(levelData.expIntoLevel)} / {levelData.expRequiredForNext}</span>
            </div>
            <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden shadow-inner border border-slate-800">
              <div
                className="bg-gradient-to-r from-indigo-600 to-indigo-400 h-full rounded-full transition-all duration-700 ease-out relative"
                style={{ width: `${Math.min(100, Math.max(0, levelData.progress))}%` }}
              >
                <div className="absolute inset-0 bg-white/20 w-full h-full animate-pulse"></div>
              </div>
            </div>
          </div>
        </header>

        {/* TABS NAVIGATION */}
        <div className="flex border-b border-slate-800 bg-slate-900 z-10 sticky top-0">
          <button
            onClick={() => setActiveTab('checklist')}
            className={`flex-1 py-3 text-sm font-semibold transition-colors flex justify-center items-center gap-2 border-b-2 ${activeTab === 'checklist' ? 'text-indigo-400 border-indigo-500 bg-indigo-500/5' : 'text-slate-500 border-transparent hover:text-slate-300'}`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><path d="m9 15 2 2 4-4"></path></svg>
            Tasks
          </button>
          <button
            onClick={() => setActiveTab('calendar')}
            className={`flex-1 py-3 text-sm font-semibold transition-colors flex justify-center items-center gap-2 border-b-2 ${activeTab === 'calendar' ? 'text-indigo-400 border-indigo-500 bg-indigo-500/5' : 'text-slate-500 border-transparent hover:text-slate-300'}`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
            History
          </button>
        </div>

        {/* MAIN CONTENT AREA */}
        <main className="flex-1 overflow-y-auto no-scrollbar pb-6">

          {/* --- TAB: CHECKLIST --- */}
          {activeTab === 'checklist' && (
            <div className="animate-in fade-in slide-in-from-left-4 duration-300">

              {/* Frequency Toggle */}
              <div className="p-4 bg-slate-900 border-b border-slate-800/50">
                <div className="flex p-1 bg-slate-950 rounded-xl border border-slate-800">
                  <button
                    onClick={() => setFrequencyTab('daily')}
                    className={`flex-1 py-1.5 text-sm font-bold rounded-lg transition-all ${frequencyTab === 'daily' ? 'bg-indigo-500 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'}`}
                  >
                    Dailies
                  </button>
                  <button
                    onClick={() => setFrequencyTab('weekly')}
                    className={`flex-1 py-1.5 text-sm font-bold rounded-lg transition-all ${frequencyTab === 'weekly' ? 'bg-indigo-500 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'}`}
                  >
                    Weeklies
                  </button>
                </div>
              </div>

              {/* Progress */}
              <div className="px-5 py-4 flex items-center justify-between border-b border-slate-800/50 bg-slate-900/50">
                <span className="text-sm font-medium text-slate-300">{frequencyTab === 'daily' ? "Today's Progress" : "This Week's Progress"}</span>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-sm font-bold text-indigo-400">{progressPercent}%</span>
                    <span className="text-xs text-slate-500 ml-2">({completedCurrent}/{currentFrequencyTasks.length})</span>
                  </div>
                  {progressPercent === 100 && (
                    <span className="bg-green-500/20 text-green-400 text-[10px] font-bold px-2 py-1 rounded">ALL DONE!</span>
                  )}
                </div>
              </div>

              {/* Category Filters - Sleek Mobile Dropdown */}
              <div className="px-4 py-3 relative z-20">
                <button
                  onClick={() => setIsCategoryOpen(!isCategoryOpen)}
                  className="w-full flex items-center justify-between bg-slate-800/80 border border-slate-700 hover:border-slate-600 text-slate-200 text-sm font-bold py-3 px-4 rounded-xl shadow-sm transition-all"
                >
                  <div className="flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-indigo-400">
                      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
                    </svg>
                    <span>Filter: <span className={activeCategory === 'All' ? 'text-slate-400 font-medium' : 'text-indigo-400'}>{activeCategory}</span></span>
                  </div>
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`text-slate-400 transition-transform duration-300 ${isCategoryOpen ? 'rotate-180' : ''}`}>
                    <polyline points="6 9 12 15 18 9"></polyline>
                  </svg>
                </button>

                {isCategoryOpen && (
                  <>
                    {/* Invisible overlay to close dropdown when clicking outside */}
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setIsCategoryOpen(false)}
                      aria-label="Close dropdown overlay"
                    />

                    <div className="absolute top-full left-4 right-4 mt-2 bg-slate-800 border border-slate-600 rounded-xl shadow-xl shadow-black/50 z-20 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                      {categories.map(cat => (
                        <button
                          key={cat}
                          onClick={() => {
                            setActiveCategory(cat);
                            setIsCategoryOpen(false);
                          }}
                          className={`w-full text-left px-5 py-3.5 text-sm font-medium transition-colors border-b border-slate-700/50 last:border-0 flex items-center justify-between
                            ${activeCategory === cat ? 'bg-indigo-500/10 text-indigo-400' : 'text-slate-300 hover:bg-slate-700/50'}
                          `}
                        >
                          {cat}
                          {activeCategory === cat && (
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-indigo-400">
                              <polyline points="20 6 9 17 4 12"></polyline>
                            </svg>
                          )}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Tasks List */}
              <div className="px-4 space-y-3 pb-8">
                {filteredData.map((item) => {
                  const isChecked = !!checkedItems[item.id];
                  const isExpanded = !!expandedItems[item.id];

                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border transition-all duration-200 overflow-hidden cursor-pointer
                        ${isChecked ? 'bg-slate-800/20 border-slate-800/50' : 'bg-slate-800/80 border-slate-700 shadow-sm hover:border-indigo-500/50'}
                      `}
                      onClick={(e) => toggleExpand(item.id, e)}
                    >
                      <div className="p-3.5 flex items-center justify-between gap-3">
                        <button
                          className={`checkbox-btn flex-shrink-0 w-8 h-8 rounded-xl flex items-center justify-center transition-all border-2 shadow-inner
                            ${isChecked
                              ? 'bg-indigo-500 border-indigo-500 text-white'
                              : 'bg-slate-900 border-slate-600 text-transparent hover:border-indigo-400'}
                          `}
                          onClick={() => handleCheck(item)}
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                            <polyline points="20 6 9 17 4 12"></polyline>
                          </svg>
                        </button>

                        <div className="flex-1 min-w-0">
                          <h3 className={`font-semibold text-sm leading-tight truncate transition-colors ${isChecked ? 'text-slate-500 line-through' : 'text-slate-200'}`}>
                            {item.title}
                          </h3>
                          <div className="flex items-center gap-2 mt-1">
                            <span className={`text-[10px] uppercase font-bold tracking-wider ${isChecked ? 'text-slate-600' : 'text-indigo-400/80'}`}>
                              {item.category}
                            </span>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${isChecked ? 'bg-slate-800 text-slate-600' : 'bg-indigo-500/10 text-indigo-400'}`}>
                              +{item.exp} EXP
                            </span>
                          </div>
                        </div>

                        <div className="flex-shrink-0 text-slate-500 p-1">
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"
                            className={`transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                          </svg>
                        </div>
                      </div>

                      <div className={`px-4 pb-3.5 pt-1 text-xs text-slate-400 border-t border-slate-700/50 bg-slate-900/50 transition-all duration-300 ease-in-out ${isExpanded ? 'block' : 'hidden'}`}>
                        <p className="leading-relaxed">{item.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* --- TAB: CALENDAR / HISTORY --- */}
          {activeTab === 'calendar' && (
            <div className="animate-in fade-in slide-in-from-right-4 duration-300 p-5">

              <div className="mb-6 text-center">
                <h2 className="text-xl font-bold text-white mb-1">Consistency Calendar</h2>
                <p className="text-xs text-slate-400">Review your past 30 days of activity.</p>
              </div>

              {/* Generate Calendar Grid for Last 30 Days */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-lg">
                <div className="grid grid-cols-7 gap-2">
                  {/* Days of week header */}
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, i) => (
                    <div key={i} className="text-center text-[10px] font-bold text-slate-500 mb-2">
                      {day}
                    </div>
                  ))}

                  {/* Calendar Cells */}
                  {(() => {
                    const cells = [];
                    const today = new Date();
                    today.setHours(0,0,0,0);

                    // Start 29 days ago (30 days total including today)
                    const startDate = new Date(today);
                    startDate.setDate(today.getDate() - 29);

                    // Pad beginning to align with Day of Week
                    const startDayOfWeek = startDate.getDay();
                    for (let i = 0; i < startDayOfWeek; i++) {
                      cells.push(<div key={`empty-${i}`} className="aspect-square opacity-20 bg-slate-800 rounded-lg"></div>);
                    }

                    // Fill days
                    for (let i = 0; i < 30; i++) {
                      const d = new Date(startDate);
                      d.setDate(startDate.getDate() + i);

                      const year = d.getFullYear();
                      const month = String(d.getMonth() + 1).padStart(2, '0');
                      const day = String(d.getDate()).padStart(2, '0');
                      const dateStr = `${year}-${month}-${day}`;

                      const isToday = dateStr === todayDate;

                      // Find in history
                      const log = history.find(h => h.date === dateStr);
                      let completionRate = 0;
                      if (log && log.checkedItems) {
                        const total = log.totalTasks || checklistData.filter(i => i.frequency === 'daily').length;
                        const done = Object.values(log.checkedItems).filter(Boolean).length;
                        completionRate = total > 0 ? (done / total) : 0;
                      }

                      // Determine color based on completion rate
                      let bgColorClass = 'bg-slate-800/50 border-slate-800'; // Default / 0%
                      let textColor = 'text-slate-600';

                      if (completionRate > 0) {
                        if (completionRate < 0.33) { bgColorClass = 'bg-indigo-900/40 border-indigo-800/50'; textColor = 'text-indigo-400/50'; }
                        else if (completionRate < 0.66) { bgColorClass = 'bg-indigo-800/60 border-indigo-700/60'; textColor = 'text-indigo-300/80'; }
                        else if (completionRate < 1) { bgColorClass = 'bg-indigo-600/80 border-indigo-500'; textColor = 'text-white'; }
                        else { bgColorClass = 'bg-emerald-500 shadow-md shadow-emerald-500/20 border-emerald-400'; textColor = 'text-white'; }
                      }

                      if (isToday) {
                        bgColorClass += ' ring-2 ring-yellow-500/50 ring-offset-2 ring-offset-slate-900';
                      }

                      cells.push(
                        <div
                          key={dateStr}
                          className={`aspect-square rounded-lg flex flex-col items-center justify-center border transition-all relative group cursor-default ${bgColorClass}`}
                          title={`${dateStr}: ${Math.round(completionRate * 100)}% complete`}
                        >
                          <span className={`text-[10px] font-bold ${textColor}`}>
                            {d.getDate()}
                          </span>

                          {/* Tooltip on hover (desktop only realistically, but good for accessibility) */}
                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 w-max px-2 py-1 bg-slate-800 text-white text-[10px] rounded opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-10 shadow-lg">
                            {dateStr} • {Math.round(completionRate * 100)}%
                          </div>
                        </div>
                      );
                    }
                    return cells;
                  })()}
                </div>
              </div>

              {/* Stats Summary */}
              <div className="mt-6 grid grid-cols-2 gap-3">
                <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-4 flex flex-col items-center justify-center text-center">
                  <span className="text-3xl font-black text-indigo-400 mb-1">{stats.exp}</span>
                  <span className="text-xs text-slate-400 font-medium uppercase tracking-wider">Total EXP</span>
                </div>
                <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-4 flex flex-col items-center justify-center text-center">
                  <span className="text-3xl font-black text-orange-400 mb-1">{stats.streak}</span>
                  <span className="text-xs text-slate-400 font-medium uppercase tracking-wider">Day Streak</span>
                </div>
              </div>

            </div>
          )}
        </main>
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}} />
    </div>
  );
}
