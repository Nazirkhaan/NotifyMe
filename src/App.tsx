import React, { useState, useEffect } from 'react'
import { Bell, Clock, Settings, Plus, Heart, Briefcase, User, Calendar, X, Minus, Music, Trash2, CheckCircle2 } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { format } from 'date-fns'
import { useNotifications } from './hooks/useNotifications'
import { useCalendarReminders } from './hooks/useCalendarReminders'
import ReminderCalendar from './components/ReminderCalendar'

declare global {
    interface Window {
        electron: {
            send: (channel: string, data?: any) => void
            invoke: (channel: string, data?: any) => Promise<any>
            on: (channel: string, callback: (...args: any[]) => void) => void
        }
    }
}

interface Notification {
    id: string
    title: string
    notes?: string
    time: string
    type: 'health' | 'work' | 'personal'
    timezone: string
    sound: string
    active: boolean
    days: number[] // 0-6 (Sun-Sat)
    actionPath?: string
    repeatValue?: number
    repeatUnit?: 'none' | 'minutes' | 'hours'
    lastTriggered?: number | null
}

const App: React.FC = () => {
    const queryParams = new URLSearchParams(window.location.search)
    const isAlert = queryParams.get('alert') === 'true'

    const [notifications, setNotifications] = useState<Notification[]>(() => {
        const saved = localStorage.getItem('notify_reminders')
        return saved ? JSON.parse(saved) : [
            { id: '1', title: 'Hydration Break', time: '10:00 AM', type: 'health', timezone: 'IST', sound: 'Funny', active: true, days: [1, 2, 3, 4, 5] },
            { id: '2', title: 'Team Sync', time: '02:00 PM', type: 'work', timezone: 'UTC', sound: 'Aruba ESA', active: true, days: [1, 3, 5] },
            { id: '3', title: 'Meditation', time: '06:00 PM', type: 'personal', timezone: 'Local', sound: 'Alarm', active: false, days: [0, 6] },
        ]
    })

    const [userName, setUserName] = useState(() => localStorage.getItem('notify_user') || 'Nasrin')
    const [soundMap, setSoundMap] = useState<{ [key: string]: string }>(() => {
        const saved = localStorage.getItem('notify_sounds')
        return saved ? JSON.parse(saved) : {
            'Alarm': '/sounds/Alarm.mp3',
            'Aruba ESA': '/sounds/Aruba ESA.mp3',
            'Danger': '/sounds/Danger.wav',
            'Funny': '/sounds/Funny.mp3'
        }
    })
    const [selectedTheme, setSelectedTheme] = useState<'glass' | 'neon' | 'minimal'>(() => (localStorage.getItem('notify_theme') as any) || 'glass')
    const [soundToast, setSoundToast] = useState<string | null>(null)

    useEffect(() => {
        localStorage.setItem('notify_reminders', JSON.stringify(notifications))
    }, [notifications])

    useEffect(() => {
        localStorage.setItem('notify_user', userName)
    }, [userName])

    useEffect(() => {
        localStorage.setItem('notify_sounds', JSON.stringify(soundMap))
    }, [soundMap])

    // Cleanup ONLY old placeholder sounds; preserve user-added custom sounds
    useEffect(() => {
        const oldSounds = ['Chime', 'Ping', 'Zen', 'Alert']
        const defaults = {
            'Alarm': '/sounds/Alarm.mp3',
            'Aruba ESA': '/sounds/Aruba ESA.mp3',
            'Danger': '/sounds/Danger.wav',
            'Funny': '/sounds/Funny.mp3'
        }
        const hasOldSounds = Object.keys(soundMap).some(s => oldSounds.includes(s))
        
        if (hasOldSounds) {
            // Preserve custom (non-old, non-default) sounds when migrating
            const customSounds: { [key: string]: string } = {}
            Object.entries(soundMap).forEach(([name, path]) => {
                if (!oldSounds.includes(name) && !defaults[name as keyof typeof defaults]) {
                    customSounds[name] = path
                }
            })
            setSoundMap({ ...defaults, ...customSounds })

            // Migrate reminders using old sound names
            setNotifications(prev => prev.map(n => {
                if (oldSounds.includes(n.sound)) {
                    return { ...n, sound: 'Alarm' }
                }
                return n
            }))
        }
    }, [])

    useEffect(() => {
        localStorage.setItem('notify_theme', selectedTheme)
    }, [selectedTheme])

    useEffect(() => {
        const handleSnooze = (id: string) => {
            const now = new Date()
            const snoozeTime = new Date(now.getTime() + 10 * 60000)
            const formattedSnoozeTime = snoozeTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase()
            
            setNotifications(prev => prev.map(n => n.id === id ? { ...n, time: formattedSnoozeTime } : n))
        }

        if (window.electron.on) {
            window.electron.on('on-snooze', handleSnooze)
        }
    }, [])

    const [activeTab, setActiveTab] = useState<'dashboard' | 'calendar' | 'settings'>('dashboard')
    const [filter, setFilter] = useState<'All' | 'Health' | 'Work' | 'Personal'>('All')
    // Integrate notifications hook
    const updateNotification = (id: string, updates: Partial<Notification>) => {
        setNotifications(prev => prev.map(n => n.id === id ? { ...n, ...updates } : n))
    }
    const { playSound } = useNotifications(notifications, soundMap, selectedTheme, isAlert, updateNotification)
    const { calendarReminders, setCalendarReminders } = useCalendarReminders(playSound, selectedTheme)

    const [isModalOpen, setIsModalOpen] = useState(false)
    const [editingId, setEditingId] = useState<string | null>(null)
    const [newReminder, setNewReminder] = useState<any>({
        title: '',
        notes: '',
        hour: '10',
        minute: '00',
        period: 'AM',
        type: 'personal',
        timezone: 'IST',
        sound: 'Chime',
        active: true,
        days: [0, 1, 2, 3, 4, 5, 6],
        actionPath: '',
        repeatValue: 1,
        repeatUnit: 'none'
    })

    const handleMinimize = () => window.electron.invoke('minimize-window')
    const handleClose = () => window.electron.invoke('close-window')

    const toggleNotification = (id: string) => {
        setNotifications(prev => prev.map(n => n.id === id ? { ...n, active: !n.active } : n))
    }

    const deleteNotification = (id: string) => {
        setNotifications(prev => prev.filter(n => n.id !== id))
    }

    const handleEdit = (notif: Notification) => {
        const [timePart, period] = notif.time.split(' ')
        const [hour, minute] = timePart.split(':')
        
        setEditingId(notif.id)
        setNewReminder({
            title: notif.title,
            notes: notif.notes || '',
            hour: hour.padStart(2, '0'),
            minute: minute.padStart(2, '0'),
            period: period,
            type: notif.type,
            timezone: notif.timezone,
            sound: notif.sound,
            active: notif.active,
            days: notif.days || [0, 1, 2, 3, 4, 5, 6],
            actionPath: notif.actionPath || '',
            repeatValue: notif.repeatValue || 1,
            repeatUnit: notif.repeatUnit || 'none'
        })
        setIsModalOpen(true)
    }

    const handleSave = () => {
        if (!newReminder.title) return
        const formattedTime = `${newReminder.hour}:${newReminder.minute} ${newReminder.period}`
        
        if (editingId) {
            setNotifications(prev => prev.map(n => n.id === editingId ? {
                ...n,
                title: newReminder.title,
                notes: newReminder.notes || '',
                time: formattedTime,
                type: newReminder.type,
                timezone: newReminder.timezone,
                sound: newReminder.sound,
                days: newReminder.days,
                actionPath: newReminder.actionPath,
                repeatValue: newReminder.repeatValue,
                repeatUnit: newReminder.repeatUnit
            } : n))
        } else {
            const notification: Notification = {
                id: Date.now().toString(),
                title: newReminder.title || '',
                notes: newReminder.notes || '',
                time: formattedTime,
                type: (newReminder.type as any) || 'personal',
                timezone: newReminder.timezone || 'IST',
                sound: newReminder.sound || 'Alarm',
                active: true,
                days: newReminder.days || [0, 1, 2, 3, 4, 5, 6],
                actionPath: newReminder.actionPath || '',
                repeatValue: newReminder.repeatValue || 1,
                repeatUnit: newReminder.repeatUnit || 'none',
                lastTriggered: null
            }
            setNotifications(prev => [...prev, notification])
        }

        setIsModalOpen(false)
        setEditingId(null)
        setNewReminder({ 
            title: '', 
            notes: '',
            hour: '10', 
            minute: '00', 
            period: 'AM', 
            type: 'personal', 
            timezone: 'IST', 
            sound: 'Alarm', 
            active: true,
            days: [0, 1, 2, 3, 4, 5, 6],
            actionPath: '',
            repeatValue: 1,
            repeatUnit: 'none'
        })
    }

    const handleDeleteSound = (soundName: string) => {
        setSoundMap(prev => {
            const newMap = { ...prev }
            delete newMap[soundName]
            return newMap
        })
        // Also update any reminders that used this sound
        setNotifications(prev => prev.map(n => n.sound === soundName ? { ...n, sound: 'Alarm' } : n))
    }

    const handleAddSound = async () => {
        const result = await window.electron.invoke('read-audio-file')
        if (result && result.name && result.dataUrl) {
            setSoundMap(prev => ({ ...prev, [result.name]: result.dataUrl }))
            setSoundToast(result.name)
            setTimeout(() => setSoundToast(null), 3500)
            // Auto-play immediately to confirm it works
            setTimeout(() => playSound(result.name), 50)
        }
    }


    // Shared settings
    const alertId = queryParams.get('id') || ''
    const alertTitle = queryParams.get('title') || 'Reminder'
    const alertBody = queryParams.get('body') || 'Something needs your attention.'
    const alertTheme = queryParams.get('theme') || 'glass'
    const alertType = queryParams.get('type') || 'info'

    useEffect(() => {
        if (isAlert) {
            // Trigger haptic vibration if supported
            if ('vibrate' in navigator) {
                navigator.vibrate([200, 100, 200])
            }
        }
    }, [isAlert])

    if (isAlert) {
        return (
            <div className="h-screen w-screen flex items-center justify-center p-2 overflow-hidden bg-transparent!">
                <motion.div
                    animate={alertTheme === 'neon' ? {} : {
                        x: [0, -5, 5, -5, 5, 0],
                    }}
                    transition={{ duration: 0.4, repeat: 1 }}
                    className="w-full h-full flex items-center justify-center"
                >
                {alertTheme === 'neon' ? (
                    <motion.div 
                        initial={{ x: 100, opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        className="w-full h-full bg-slate-950 rounded-lg border-2 border-blue-500/50 shadow-[0_0_15px_rgba(59,130,246,0.5)] flex flex-col items-center justify-between p-6 relative overflow-hidden group"
                    >
                        <div className="absolute top-0 left-0 w-1 h-full bg-blue-500 shadow-[0_0_10px_#3b82f6]" />
                        <div className="space-y-4">
                            <motion.div 
                                animate={{ 
                                    rotate: [0, -15, 15, -15, 15, 0],
                                    scale: [1, 1.15, 1]
                                }}
                                transition={{ 
                                    duration: 0.35, 
                                    repeat: Infinity, 
                                    repeatDelay: 1 
                                }}
                                className="w-12 h-12 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-400 shadow-[0_0_8px_currentColor]"
                            >
                                <Bell size={24} />
                            </motion.div>
                            <div className="space-y-1">
                                <h3 className="text-white font-black uppercase tracking-wider text-xl">{alertTitle}</h3>
                                <p className="text-blue-200/70 text-xs font-medium italic">{alertBody}</p>
                            </div>
                        </div>
                        <div className="flex gap-2 w-full">
                            <button onClick={() => window.electron.invoke('close-alert-window')} className="flex-1 py-2 bg-blue-600/20 hover:bg-blue-600/40 text-blue-400 border border-blue-500/30 rounded font-bold text-xs uppercase tracking-tighter transition-all">Dismiss</button>
                        </div>
                    </motion.div>
                ) : alertTheme === 'minimal' ? (
                    <motion.div 
                        initial={{ y: 20, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        className="w-full h-full bg-white rounded-sm border-l-4 border-slate-900 shadow-2xl flex flex-col justify-between p-6"
                    >
                        <div className="flex items-start justify-between">
                            <div className="space-y-1">
                                <h3 className="text-slate-900 font-medium text-2xl tracking-tight">{alertTitle}</h3>
                                <p className="text-slate-500 text-sm">{alertBody}</p>
                            </div>
                            <motion.div 
                                animate={{ 
                                    rotate: [0, -20, 20, -20, 20, 0] 
                                }}
                                transition={{ 
                                    duration: 0.3, 
                                    repeat: Infinity, 
                                    repeatDelay: 0.8 
                                }}
                                className="text-slate-900"
                            >
                                <Bell size={24} />
                            </motion.div>
                        </div>
                        <button onClick={() => window.electron.invoke('close-alert-window')} className="w-full py-2 bg-slate-900 text-white font-bold text-xs uppercase tracking-widest hover:bg-slate-800 transition-colors">Dismiss</button>
                    </motion.div>
                ) : (
                    /* Default Glass Theme */
                    <motion.div 
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="glass w-full h-full rounded-[32px] p-5 flex flex-col items-center justify-center gap-4 text-center relative overflow-hidden border border-white/20 shadow-2xl shadow-black/50"
                    >
                        <div className="absolute top-0 inset-x-0 h-1.5 bg-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.5)]" />
                        <div className="flex flex-col items-center gap-2">
                            <motion.div 
                                animate={{ 
                                    rotate: [0, -12, 12, -12, 12, 0],
                                    scale: [1, 1.1, 1] 
                                }}
                                transition={{ 
                                    duration: 0.4, 
                                    repeat: Infinity, 
                                    repeatDelay: 0.6 
                                }}
                                className="w-12 h-12 bg-blue-500/20 rounded-full flex items-center justify-center ring-4 ring-blue-500/10"
                            >
                                <Bell className="w-6 h-6 text-blue-400" />
                            </motion.div>
                            <div className="space-y-1">
                                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-blue-400/80">Reminder Alert</span>
                                <h1 className="text-2xl font-black text-white tracking-tight leading-tight max-w-[300px] truncate">{alertTitle}</h1>
                                <p className="text-blue-100/70 text-xs mt-1 font-medium italic leading-relaxed line-clamp-3 max-w-[300px]">{alertBody}</p>
                            </div>
                        </div>
                        <div className="flex gap-3 w-full mb-1">
                            <button onClick={() => window.electron.invoke('snooze-reminder', alertId)} className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 text-slate-300 rounded-2xl font-bold text-xs transition-all active:scale-95 flex flex-col items-center justify-center border border-white/5">
                                <span>Snooze</span>
                                <span className="text-[8px] opacity-40 uppercase tracking-widest mt-0.5">10 Mins</span>
                            </button>
                            <button onClick={() => window.electron.invoke('close-alert-window')} className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl font-bold text-xs shadow-lg shadow-blue-600/20 transition-all active:scale-95 border border-blue-400/30">Dismiss</button>
                        </div>
                    </motion.div>
                )}
                </motion.div>
            </div>
        )
    }

    const filteredNotifications = notifications.filter(n =>
        filter === 'All' ? true : n.type.toLowerCase() === filter.toLowerCase()
    )

    return (
        <div className="flex flex-col h-screen overflow-hidden app-bg">
            {/* Custom Titlebar */}
            <header className="flex items-center justify-between px-5 py-3 bg-slate-900/40 border-b border-white/5 shrink-0 drag backdrop-blur-xl">
                <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-linear-to-br from-blue-500 to-violet-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
                        <Bell className="w-4 h-4 text-white" />
                    </div>
                    <span className="font-display font-bold tracking-tight gradient-text text-lg">NotifyMe</span>
                </div>
                <div className="flex items-center gap-1">
                    <button onClick={handleMinimize} className="p-1.5 hover:bg-white/8 rounded-md transition-colors text-slate-400 hover:text-white">
                        <Minus className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={handleClose} className="p-1.5 hover:bg-rose-500/20 hover:text-rose-400 rounded-md transition-colors text-slate-400">
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            </header>

            {/* Main Content */}
            <main className="flex-1 overflow-y-auto p-6 scrollbar-hide">
                <div className="flex flex-col space-y-6 mb-8">
                    <div className="flex items-center justify-between">
                        <div>
                            <h1 className="text-3xl font-display font-bold text-white tracking-tight">
                                {activeTab === 'settings' ? 'Settings' : `Hello, ${userName} 👋`}
                            </h1>
                            <p className="text-slate-500 mt-1 text-sm">
                                {activeTab === 'dashboard' ? `You have ${notifications.filter(n => n.active).length} active reminders today.` : 
                                 activeTab === 'calendar' ? 'Schedule future events and one-time tasks.' : 
                                 'Manage your account and preferences.'}
                            </p>
                        </div>
                        {activeTab !== 'settings' && (
                            <button
                                onClick={() => activeTab === 'dashboard' ? setIsModalOpen(true) : null}
                                className={`btn-primary items-center gap-2 px-5 py-2.5 text-white rounded-xl font-semibold text-sm active:scale-95 transition-all ${activeTab === 'calendar' ? 'opacity-0 cursor-default' : 'flex'}`}
                            >
                                <Plus className="w-4 h-4" />
                                New Reminder
                            </button>
                        )}
                    </div>

                    {activeTab !== 'settings' && (
                        <div className="flex items-center gap-2 pb-2">
                            <button
                                onClick={() => setActiveTab('dashboard')}
                                className={`px-4 py-2 font-bold text-sm rounded-lg transition-all ${activeTab === 'dashboard' ? 'bg-white/10 text-white shadow-lg' : 'text-slate-400 hover:bg-white/5'}`}
                            >
                                Daily Reminders
                            </button>
                            <button
                                onClick={() => setActiveTab('calendar')}
                                className={`flex items-center gap-2 px-4 py-2 font-bold text-sm rounded-lg transition-all ${activeTab === 'calendar' ? 'bg-white/10 text-white shadow-lg' : 'text-slate-400 hover:bg-white/5'}`}
                            >
                                <Calendar className="w-4 h-4" />
                                Calendar
                            </button>
                        </div>
                    )}
                </div>

                <AnimatePresence mode="wait">
                    {activeTab === 'dashboard' ? (
                        <motion.div
                            key="dashboard"
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 20 }}
                            className="space-y-8"
                        >

                            {/* Categories Scroller */}
                            <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide">
                                {['All', 'Health', 'Work', 'Personal'].map((cat) => (
                                    <button
                                        key={cat}
                                        onClick={() => setFilter(cat as any)}
                                        className={`px-6 py-2 rounded-full text-sm font-medium transition-all border active:scale-95 whitespace-nowrap ${filter === cat
                                            ? 'bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-500/20'
                                            : 'glass text-slate-400 border-white/5 hover:bg-white/10'
                                            }`}
                                    >
                                        {cat}
                                    </button>
                                ))}
                            </div>

                            {/* Notifications Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <AnimatePresence mode="popLayout">
                                    {filteredNotifications.map((notif) => (
                                        <motion.div
                                            key={notif.id}
                                            layout
                                            initial={{ opacity: 0, scale: 0.9 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            exit={{ opacity: 0, scale: 0.9 }}
                                        className={`glass p-5 rounded-2xl relative overflow-hidden group transition-all duration-200 ${
                                            !notif.active && 'opacity-50'
                                        } ${
                                            notif.type === 'health' ? 'card-glow-health hover:shadow-pink-500/10 hover:shadow-lg' :
                                            notif.type === 'work' ? 'card-glow-work hover:shadow-blue-500/10 hover:shadow-lg' :
                                            'card-glow-personal hover:shadow-violet-500/10 hover:shadow-lg'
                                        }`}
                                        >
                                            <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-100 transition-opacity">
                                                {notif.type === 'health' && <Heart className="w-12 h-12 text-rose-500" />}
                                                {notif.type === 'work' && <Briefcase className="w-12 h-12 text-blue-500" />}
                                                {notif.type === 'personal' && <User className="w-12 h-12 text-emerald-500" />}
                                            </div>

                                            <div className="flex items-start justify-between relative z-10">
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-2">
                                                        <span className={`w-2 h-2 rounded-full ${notif.type === 'health' ? 'bg-rose-500' : notif.type === 'work' ? 'bg-blue-500' : 'bg-emerald-500'}`} />
                                                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">{notif.type}</span>
                                                    </div>
                                                    <h3 className="text-xl font-bold text-white">{notif.title}</h3>
                                                    {notif.notes && (
                                                        <p className="text-slate-500 text-xs mt-1 italic leading-relaxed line-clamp-2 max-w-[220px]">{notif.notes}</p>
                                                    )}
                                                    <div className="flex items-center gap-4 text-slate-400 text-sm mt-2">
                                                        <div className="flex items-center gap-1">
                                                            <Clock className="w-4 h-4" />
                                                            {notif.time}
                                                        </div>
                                                        <div className="flex gap-1">
                                                            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, dIdx) => (
                                                                <span 
                                                                    key={dIdx} 
                                                                    className={`text-[9px] font-bold ${notif.days?.includes(dIdx) ? 'text-blue-400' : 'text-slate-700'}`}
                                                                >
                                                                    {day}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex flex-col items-end gap-4">
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation()
                                                            toggleNotification(notif.id)
                                                        }}
                                                        className={`w-12 h-6 rounded-full relative transition-all duration-300 ${
                                                            notif.active
                                                                ? 'bg-linear-to-r from-blue-600 to-violet-600 shadow-lg shadow-blue-500/30'
                                                                : 'bg-slate-800'
                                                        }`}
                                                        aria-label={notif.active ? 'Deactivate reminder' : 'Activate reminder'}
                                                    >
                                                        <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow-sm transition-all duration-300 ${notif.active ? 'left-7' : 'left-1'}`} />
                                                    </button>
                                                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                        <button 
                                                            onClick={(e) => {
                                                                e.stopPropagation()
                                                                handleEdit(notif)
                                                            }}
                                                            className="p-2 hover:bg-white/10 rounded-lg text-slate-500 hover:text-white transition-colors"
                                                            title="Edit Reminder"
                                                        >
                                                            <Calendar className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            onClick={() => deleteNotification(notif.id)}
                                                            className="p-2 hover:bg-rose-500/20 rounded-lg text-slate-500 hover:text-rose-400 transition-colors"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </motion.div>
                                    ))}
                                </AnimatePresence>

                                {filteredNotifications.length === 0 && (
                                    <div className="col-span-full py-20 flex flex-col items-center justify-center text-slate-500 space-y-4">
                                        <div className="p-4 bg-slate-900 rounded-full">
                                            <Bell className="w-8 h-8 opacity-20" />
                                        </div>
                                        <p>No reminders found in this category.</p>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    ) : activeTab === 'calendar' ? (
                        <motion.div
                            key="calendar"
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                        >
                            <div className="flex-1 min-h-[500px]">
                                <ReminderCalendar 
                                    reminders={calendarReminders} 
                                    setReminders={setCalendarReminders} 
                                    soundMap={soundMap}
                                />
                            </div>
                        </motion.div>
                    ) : (
                        <motion.div
                            key="settings"
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            className="max-w-2xl mx-auto space-y-8"
                        >

                            {/* Profile Section */}
                            <section className="glass p-6 rounded-2xl border border-white/10 space-y-4">
                                <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500">Profile</h3>
                                <div className="space-y-4">
                                    <div className="space-y-2">
                                        <label className="text-xs font-medium text-slate-400 ml-1">Your Name</label>
                                        <input
                                            type="text"
                                            value={userName}
                                            onChange={(e) => setUserName(e.target.value)}
                                            className="w-full bg-slate-900/50 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500/50 transition-colors"
                                        />
                                    </div>
                                </div>
                            </section>

                            {/* Sounds Section */}
                            <section className="glass p-6 rounded-2xl border border-white/10 space-y-4">
                                <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500">Sounds & Alerts</h3>
                                <div className="space-y-3">
                                    {Object.keys(soundMap).map(sound => (
                                        <div key={sound} className="flex items-center justify-between p-3 bg-white/5 rounded-lg border border-white/5 group/sound">
                                            <div className="flex items-center gap-3">
                                                <Music className="w-4 h-4 text-purple-400" />
                                                <span className="text-white text-sm">{sound}</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button 
                                                    onClick={() => playSound(sound)}
                                                    className="text-xs text-blue-400 hover:text-blue-300 font-medium px-2 py-1 rounded hover:bg-white/5 transition-colors"
                                                >
                                                    Test
                                                </button>
                                                <button 
                                                    onClick={() => handleDeleteSound(sound)}
                                                    className="p-1.5 text-slate-500 hover:text-rose-400 transition-all rounded-md hover:bg-rose-500/10"
                                                    title="Delete Sound"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                    <button
                                        onClick={handleAddSound}
                                        className="w-full mt-2 py-3 border border-dashed border-white/10 hover:border-blue-500/40 rounded-xl text-slate-400 hover:text-blue-300 transition-all text-sm flex items-center justify-center gap-2"
                                    >
                                        <Plus className="w-4 h-4" />
                                        <span>Import Sound File</span>
                                    </button>
                                    {soundToast && (
                                        <div className="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-xs animate-pulse">
                                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                            <span>"{soundToast}" added and playing!</span>
                                        </div>
                                    )}
                                </div>
                            </section>

                            {/* Theme Section */}
                            <section className="glass p-6 rounded-2xl border border-white/10 space-y-4">
                                <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500">Popup Design</h3>
                                <div className="grid grid-cols-3 gap-3">
                                    {(['glass', 'neon', 'minimal'] as const).map(t => (
                                        <button
                                            key={t}
                                            onClick={() => setSelectedTheme(t)}
                                            className={`py-3 rounded-xl border transition-all text-xs font-bold uppercase tracking-wider ${selectedTheme === t
                                                ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-500/20'
                                                : 'bg-white/5 border-white/5 text-slate-400 hover:bg-white/10'
                                                }`}
                                        >
                                            {t}
                                        </button>
                                    ))}
                                </div>
                                <button
                                    onClick={() => window.electron.send('show-notification', { id: 'test', title: 'Design Preview', body: 'This is how your popup looks!', theme: selectedTheme })}
                                    className="w-full mt-2 py-3 bg-white/10 hover:bg-white/20 rounded-xl text-white transition-all text-sm flex items-center justify-center gap-2 font-medium"
                                >
                                    <Bell className="w-4 h-4" />
                                    Test Design
                                </button>
                            </section>

                            {/* App Info & Diagnostics */}
                            <section className="glass p-6 rounded-2xl border border-white/10 space-y-4">
                                <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500">App Info & Diagnostics</h3>
                                <div className="space-y-4">
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-slate-400">Version</span>
                                        <span className="text-white">1.0.0</span>
                                    </div>
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-slate-400">Framework</span>
                                        <span className="text-white font-mono">React + Electron</span>
                                    </div>
                                </div>
                            </section>
                        </motion.div>
                    )}
                </AnimatePresence>
            </main>

            {/* Navigation Footer */}
            <nav className="h-16 glass border-t border-white/10 flex items-center justify-around shrink-0 relative z-20">
                <button
                    onClick={() => setActiveTab('dashboard')}
                    className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'dashboard' ? 'text-blue-400' : 'text-slate-500 hover:text-white'}`}
                >
                    <Bell className="w-6 h-6" />
                    <span className="text-[10px] uppercase font-bold tracking-widest">Reminders</span>
                    {activeTab === 'dashboard' && <motion.div layoutId="tab" className="absolute bottom-0 w-12 h-1 bg-blue-400 rounded-t-full" />}
                </button>
                <button
                    onClick={() => setActiveTab('settings')}
                    className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'settings' ? 'text-blue-400' : 'text-slate-500 hover:text-white'}`}
                >
                    <Settings className="w-6 h-6" />
                    <span className="text-[10px] uppercase font-bold tracking-widest">Settings</span>
                    {activeTab === 'settings' && <motion.div layoutId="tab" className="absolute bottom-0 w-12 h-1 bg-blue-400 rounded-t-full" />}
                </button>
            </nav>

            {/* New Reminder Modal */}
            <AnimatePresence>
                {isModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setIsModalOpen(false)}
                            className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
                        />
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 20 }}
                            className="relative w-full max-w-md glass p-8 rounded-3xl border border-white/10 shadow-2xl max-h-[85vh] overflow-y-auto custom-scrollbar"
                        >
                            <div className="flex items-center justify-between mb-8">
                                <h2 className="text-2xl font-bold text-white">{editingId ? 'Edit Reminder' : 'New Reminder'}</h2>
                                <button
                                    onClick={() => {
                                        setIsModalOpen(false)
                                        setEditingId(null)
                                    }}
                                    className="p-2 hover:bg-white/10 rounded-full text-slate-400 hover:text-white transition-colors"
                                >
                                    <X className="w-6 h-6" />
                                </button>
                            </div>

                            <div className="space-y-6">
                                <div className="space-y-2">
                                    <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Title</label>
                                    <input
                                        autoFocus
                                        type="text"
                                        placeholder="What should we remind you of?"
                                        value={newReminder.title}
                                        onChange={(e) => setNewReminder({ ...newReminder, title: e.target.value })}
                                        className="w-full bg-slate-900/50 border border-white/5 rounded-xl px-4 py-3 text-white placeholder:text-slate-600 focus:outline-none focus:border-blue-500/50 transition-colors"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Notes <span className="normal-case font-normal text-slate-600">(optional)</span></label>
                                    <textarea
                                        placeholder="Add context, steps, or any helpful details..."
                                        value={newReminder.notes}
                                        onChange={(e) => setNewReminder({ ...newReminder, notes: e.target.value })}
                                        rows={3}
                                        className="w-full bg-slate-900/50 border border-white/5 rounded-xl px-4 py-3 text-white placeholder:text-slate-600 focus:outline-none focus:border-blue-500/50 transition-colors resize-none leading-relaxed text-sm"
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Time</label>
                                        <div className="flex gap-2">
                                            <select
                                                value={newReminder.hour}
                                                onChange={(e) => setNewReminder({ ...newReminder, hour: e.target.value })}
                                                className="w-full bg-slate-900/50 border border-white/5 rounded-xl px-2 py-3 text-white focus:outline-none focus:border-blue-500/50 transition-colors appearance-none text-center"
                                            >
                                                {Array.from({ length: 12 }, (_, i) => (i + 1).toString().padStart(2, '0')).map(h => (
                                                    <option key={h} value={h} className="bg-slate-900 text-white">{h}</option>
                                                ))}
                                            </select>
                                            <select
                                                value={newReminder.minute}
                                                onChange={(e) => setNewReminder({ ...newReminder, minute: e.target.value })}
                                                className="w-full bg-slate-900/50 border border-white/5 rounded-xl px-2 py-3 text-white focus:outline-none focus:border-blue-500/50 transition-colors appearance-none text-center"
                                            >
                                                {Array.from({ length: 60 }, (_, i) => i.toString().padStart(2, '0')).map(m => (
                                                    <option key={m} value={m} className="bg-slate-900 text-white">{m}</option>
                                                ))}
                                            </select>
                                            <select
                                                value={newReminder.period}
                                                onChange={(e) => setNewReminder({ ...newReminder, period: e.target.value })}
                                                className="w-full bg-slate-900/50 border border-white/5 rounded-xl px-2 py-3 text-white focus:outline-none focus:border-blue-500/50 transition-colors appearance-none text-center"
                                            >
                                                <option value="AM" className="bg-slate-900 text-white">AM</option>
                                                <option value="PM" className="bg-slate-900 text-white">PM</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Category</label>
                                        <select
                                            value={newReminder.type}
                                            onChange={(e) => setNewReminder({ ...newReminder, type: e.target.value as any })}
                                            className="w-full bg-slate-900/50 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500/50 transition-colors appearance-none"
                                        >
                                            <option value="health" className="bg-slate-900 text-white">Health</option>
                                            <option value="work" className="bg-slate-900 text-white">Work</option>
                                            <option value="personal" className="bg-slate-900 text-white">Personal</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Timezone</label>
                                        <select
                                            value={newReminder.timezone}
                                            onChange={(e) => setNewReminder({ ...newReminder, timezone: e.target.value })}
                                            className="w-full bg-slate-900/50 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500/50 transition-colors appearance-none"
                                        >
                                            <option value="IST" className="bg-slate-900 text-white">IST (Indian Standard Time)</option>
                                            <option value="Local" className="bg-slate-900 text-white">Local System Time</option>
                                            <option value="UTC" className="bg-slate-900 text-white">UTC</option>
                                            <option value="EST" className="bg-slate-900 text-white">EST</option>
                                        </select>
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Sound</label>
                                        <select
                                            value={newReminder.sound}
                                            onChange={(e) => setNewReminder({ ...newReminder, sound: e.target.value })}
                                            className="w-full bg-slate-900/50 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500/50 transition-colors appearance-none"
                                        >
                                            {Object.keys(soundMap).map(sound => (
                                                <option key={sound} value={sound} className="bg-slate-900 text-white">{sound}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">App Path / URL (Optional)</label>
                                    <input
                                        type="text"
                                        placeholder="C:\App.exe or https://example.com"
                                        value={newReminder.actionPath}
                                        onChange={(e) => setNewReminder({ ...newReminder, actionPath: e.target.value })}
                                        className="w-full bg-slate-900/50 border border-white/5 rounded-xl px-4 py-3 text-white placeholder:text-slate-600 focus:outline-none focus:border-blue-500/50 transition-colors"
                                    />
                                    <p className="text-[10px] text-slate-500 ml-1 italic">Launches an app or opens a URL when this reminder alerts.</p>
                                </div>

                                {/* Repeat Interval */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Repeat Every</label>
                                        <input
                                            type="number"
                                            min="1"
                                            max="365"
                                            value={newReminder.repeatValue}
                                            onChange={(e) => setNewReminder({ ...newReminder, repeatValue: Math.max(1, parseInt(e.target.value) || 1) })}
                                            className="w-full bg-slate-900/50 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500/50 transition-colors"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Unit</label>
                                        <select
                                            value={newReminder.repeatUnit}
                                            onChange={(e) => setNewReminder({ ...newReminder, repeatUnit: e.target.value })}
                                            className="w-full bg-slate-900/50 border border-white/5 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500/50 transition-colors appearance-none"
                                        >
                                            <option value="none" className="bg-slate-900 text-white">None (Once)</option>
                                            <option value="minutes" className="bg-slate-900 text-white">Minutes</option>
                                            <option value="hours" className="bg-slate-900 text-white">Hours</option>
                                        </select>
                                    </div>
                                </div>

                                {/* Custom Recurrence */}
                                <div className="space-y-3">
                                    <label className="text-xs font-bold uppercase tracking-widest text-slate-500 ml-1">Repeat On</label>
                                    <div className="flex justify-between items-center bg-white/5 p-2 rounded-2xl border border-white/5">
                                        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => (
                                            <button
                                                key={index}
                                                type="button"
                                                onClick={() => {
                                                    const currentDays = [...(newReminder.days || [])]
                                                    if (currentDays.includes(index)) {
                                                        setNewReminder({ ...newReminder, days: currentDays.filter(d => d !== index) })
                                                    } else {
                                                        setNewReminder({ ...newReminder, days: [...currentDays, index].sort() })
                                                    }
                                                }}
                                                className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold transition-all ${
                                                    newReminder.days?.includes(index)
                                                        ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/40'
                                                        : 'bg-slate-800 text-slate-500 hover:text-slate-300'
                                                }`}
                                            >
                                                {day}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <button
                                    onClick={handleSave}
                                    disabled={!newReminder.title}
                                    className="w-full mt-4 flex items-center justify-center gap-2 py-4 btn-primary disabled:opacity-40 disabled:pointer-events-none text-white rounded-2xl font-bold transition-all active:scale-[0.98]"
                                >
                                    <CheckCircle2 className="w-5 h-5" />
                                    {editingId ? 'Update Changes' : 'Save Reminder'}
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    )
}

export default App
