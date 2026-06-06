import React, { useState } from 'react'
import Calendar from 'react-calendar'
import { format } from 'date-fns'
import { Plus, X, Bell, Trash2, CheckCircle2 } from 'lucide-react'
import { CalendarNotification } from '../hooks/useCalendarReminders'
import { motion, AnimatePresence } from 'framer-motion'

import 'react-calendar/dist/Calendar.css'

interface ReminderCalendarProps {
    reminders: CalendarNotification[]
    setReminders: React.Dispatch<React.SetStateAction<CalendarNotification[]>>
    soundMap: { [key: string]: string }
}

interface DraftCalendarNotification extends Partial<CalendarNotification> {
    hour: string
    minute: string
    period: string
}

const ReminderCalendar: React.FC<ReminderCalendarProps> = ({ reminders, setReminders, soundMap }) => {
    const [selectedDate, setSelectedDate] = useState<Date>(new Date())
    const [isCreating, setIsCreating] = useState(false)
    const [editingId, setEditingId] = useState<string | null>(null)

    const [newReminder, setNewReminder] = useState<DraftCalendarNotification>({
        title: '',
        notes: '',
        time: '10:00 AM',
        hour: '10',
        minute: '00',
        period: 'AM',
        type: 'personal',
        timezone: 'IST',
        sound: 'Alarm',
        repeatValue: 1,
        repeatUnit: 'none',
        actionPath: ''
    })

    const formattedSelectedDate = format(selectedDate, 'yyyy-MM-dd')
    const remindersForSelectedDate = reminders.filter(r => r.date === formattedSelectedDate)

    const handleDateChange = (value: any) => {
        if (value instanceof Date) {
            setSelectedDate(value)
            setIsCreating(false)
        }
    }

    const tileContent = ({ date, view }: { date: Date, view: string }) => {
        if (view === 'month') {
            const dateStr = format(date, 'yyyy-MM-dd')
            const hasReminder = reminders.some(r => r.date === dateStr)
            if (hasReminder) {
                return (
                    <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex gap-0.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-blue-500 shadow-[0_0_5px_rgba(59,130,246,0.8)]" />
                    </div>
                )
            }
        }
        return null
    }

    const handleSave = () => {
        if (!newReminder.title) return

        const formattedTime = `${newReminder.hour}:${newReminder.minute} ${newReminder.period}`

        if (editingId) {
            setReminders(prev => prev.map(n => n.id === editingId ? {
                ...n,
                title: newReminder.title || '',
                notes: newReminder.notes || '',
                time: formattedTime,
                type: (newReminder.type as any) || 'personal',
                timezone: newReminder.timezone || 'IST',
                sound: newReminder.sound || 'Alarm',
                repeatValue: newReminder.repeatValue,
                repeatUnit: newReminder.repeatUnit as any,
                actionPath: newReminder.actionPath || ''
            } : n))
        } else {
            const notification: CalendarNotification = {
                id: `cal-${Date.now().toString()}`,
                title: newReminder.title || '',
                notes: newReminder.notes || '',
                date: formattedSelectedDate,
                time: formattedTime,
                type: (newReminder.type as any) || 'personal',
                timezone: newReminder.timezone || 'IST',
                sound: newReminder.sound || 'Alarm',
                active: true,
                repeatValue: newReminder.repeatValue || 1,
                repeatUnit: (newReminder.repeatUnit as any) || 'none',
                actionPath: newReminder.actionPath || '',
                lastTriggered: null
            }
            setReminders(prev => [...prev, notification])
        }

        setIsCreating(false)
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
            repeatValue: 1,
            repeatUnit: 'none',
            actionPath: ''
        })
    }

    const handleDelete = (id: string, e: React.MouseEvent) => {
        e.stopPropagation()
        setReminders(prev => prev.filter(n => n.id !== id))
    }

    const handleEdit = (notif: CalendarNotification) => {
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
            repeatValue: notif.repeatValue || 1,
            repeatUnit: notif.repeatUnit || 'none',
            actionPath: notif.actionPath || ''
        } as any)
        setIsCreating(true)
    }

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full p-2">
            {/* Calendar Side */}
            <div className="lg:col-span-7 glass p-6 rounded-3xl border border-white/10 flex flex-col relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 rounded-full blur-[80px] -translate-y-1/2 translate-x-1/2 pointer-events-none" />
                
                <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                    Schedule Calendar
                </h2>
                
                <div className="flex-1 w-full flex items-start justify-center calendar-wrapper">
                    <Calendar
                        onChange={handleDateChange}
                        value={selectedDate}
                        tileContent={tileContent}
                        className="w-full bg-transparent border-none font-sans text-white custom-react-calendar"
                        calendarType="gregory"
                        next2Label={null}
                        prev2Label={null}
                    />
                </div>
            </div>

            {/* Details Side */}
            <div className="lg:col-span-5 flex flex-col gap-4 max-h-full">
                <div className="glass p-6 rounded-3xl border border-white/10 flex flex-col justify-between items-start">
                    <div>
                        <h3 className="text-slate-400 font-bold uppercase tracking-widest text-xs mb-1">Selected Date</h3>
                        <p className="text-2xl font-black text-white">{format(selectedDate, 'MMMM d, yyyy')}</p>
                    </div>
                    {!isCreating && (
                        <button
                            onClick={() => setIsCreating(true)}
                            className="mt-4 px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold text-sm shadow-lg shadow-blue-500/20 transition-all flex items-center gap-2 w-full justify-center"
                        >
                            <Plus className="w-4 h-4" /> Add Reminder on this date
                        </button>
                    )}
                </div>

                <div className="flex-1 flex flex-col gap-3 overflow-y-auto custom-scrollbar pr-1 pb-4">
                    <AnimatePresence mode="popLayout">
                        {isCreating ? (
                            <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                className="glass p-5 rounded-2xl border border-white/10 space-y-4 shadow-xl relative"
                            >
                                <button
                                    onClick={() => {
                                        setIsCreating(false)
                                        setEditingId(null)
                                    }}
                                    className="absolute top-4 right-4 p-1 rounded-full bg-white/5 hover:bg-white/10 text-slate-400"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                                <h4 className="text-white font-bold">{editingId ? 'Edit' : 'New'} Calendar Reminder</h4>
                                
                                <div className="space-y-3">
                                    <input
                                        type="text"
                                        placeholder="Title"
                                        value={newReminder.title}
                                        onChange={(e) => setNewReminder({ ...newReminder, title: e.target.value })}
                                        className="w-full bg-slate-900/50 border border-white/5 rounded-lg px-3 py-2 text-sm text-white focus:border-blue-500/50 focus:outline-none"
                                    />
                                    <textarea
                                        placeholder="Add notes (context, steps, etc.)"
                                        value={newReminder.notes}
                                        onChange={(e) => setNewReminder({ ...newReminder, notes: e.target.value })}
                                        className="w-full bg-slate-900/50 border border-white/5 rounded-lg px-3 py-2 text-sm text-white focus:border-blue-500/50 focus:outline-none resize-none"
                                        rows={3}
                                    />

                                    <div className="space-y-1">
                                        <label className="text-[10px] uppercase text-slate-500 font-bold ml-1">App Path / URL (Optional)</label>
                                        <input
                                            type="text"
                                            placeholder="C:\App.exe or https://example.com"
                                            value={newReminder.actionPath}
                                            onChange={(e) => setNewReminder({ ...newReminder, actionPath: e.target.value })}
                                            className="w-full bg-slate-900/50 border border-white/5 rounded-lg px-3 py-2 text-sm text-white focus:border-blue-500/50 focus:outline-none"
                                        />
                                        <p className="text-[9px] text-slate-500 ml-1 italic">Launches an app or opens a URL when this reminder alerts.</p>
                                    </div>
                                    
                                    <div className="grid grid-cols-3 gap-2">
                                        <select
                                            value={(newReminder as any).hour}
                                            onChange={(e) => setNewReminder({ ...newReminder, hour: e.target.value } as any)}
                                            className="bg-slate-900/50 border border-white/5 rounded-lg px-2 py-2 text-sm text-white appearance-none text-center"
                                        >
                                            {Array.from({ length: 12 }, (_, i) => (i + 1).toString().padStart(2, '0')).map(h => (
                                                <option key={h} value={h} className="bg-slate-900">{h}</option>
                                            ))}
                                        </select>
                                        <select
                                            value={(newReminder as any).minute}
                                            onChange={(e) => setNewReminder({ ...newReminder, minute: e.target.value } as any)}
                                            className="bg-slate-900/50 border border-white/5 rounded-lg px-2 py-2 text-sm text-white appearance-none text-center"
                                        >
                                            {Array.from({ length: 60 }, (_, i) => i.toString().padStart(2, '0')).map(m => (
                                                <option key={m} value={m} className="bg-slate-900">{m}</option>
                                            ))}
                                        </select>
                                        <select
                                            value={(newReminder as any).period}
                                            onChange={(e) => setNewReminder({ ...newReminder, period: e.target.value } as any)}
                                            className="bg-slate-900/50 border border-white/5 rounded-lg px-2 py-2 text-sm text-white appearance-none text-center"
                                        >
                                            <option value="AM" className="bg-slate-900">AM</option>
                                            <option value="PM" className="bg-slate-900">PM</option>
                                        </select>
                                    </div>

                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="space-y-1">
                                            <label className="text-[10px] uppercase text-slate-500 font-bold ml-1">Sound</label>
                                            <select
                                                value={newReminder.sound}
                                                onChange={(e) => setNewReminder({ ...newReminder, sound: e.target.value })}
                                                className="w-full bg-slate-900/50 border border-white/5 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500/50 appearance-none"
                                            >
                                                {Object.keys(soundMap).map(sound => (
                                                    <option key={sound} value={sound} className="bg-slate-900 text-white">{sound}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-[10px] uppercase text-slate-500 font-bold ml-1">Category</label>
                                            <select
                                                value={newReminder.type}
                                                onChange={(e) => setNewReminder({ ...newReminder, type: e.target.value as any })}
                                                className="w-full bg-slate-900/50 border border-white/5 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500/50 appearance-none"
                                            >
                                                <option value="health" className="bg-slate-900">Health</option>
                                                <option value="work" className="bg-slate-900">Work</option>
                                                <option value="personal" className="bg-slate-900">Personal</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-3 pb-3 border-b border-white/5">
                                        <div className="space-y-1">
                                            <label className="text-[10px] uppercase text-slate-500 font-bold ml-1">Repeat Every</label>
                                            <input
                                                type="number"
                                                min="1"
                                                value={newReminder.repeatValue}
                                                onChange={(e) => setNewReminder({ ...newReminder, repeatValue: Math.max(1, parseInt(e.target.value) || 1) })}
                                                className="w-full bg-slate-900/50 border border-white/5 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500/50"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-[10px] uppercase text-slate-500 font-bold ml-1">Unit</label>
                                            <select
                                                value={newReminder.repeatUnit}
                                                onChange={(e) => setNewReminder({ ...newReminder, repeatUnit: e.target.value as any })}
                                                className="w-full bg-slate-900/50 border border-white/5 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500/50 appearance-none"
                                            >
                                                <option value="none" className="bg-slate-900">None</option>
                                                <option value="minutes" className="bg-slate-900">Minutes</option>
                                                <option value="hours" className="bg-slate-900">Hours</option>
                                            </select>
                                        </div>
                                    </div>

                                    <button
                                        onClick={handleSave}
                                        disabled={!newReminder.title}
                                        className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-bold text-sm shadow-lg shadow-blue-500/20 disabled:opacity-50"
                                    >
                                        Save Reminder
                                    </button>
                                </div>
                            </motion.div>
                        ) : (
                            remindersForSelectedDate.length === 0 ? (
                                <motion.div 
                                    initial={{ opacity: 0 }} 
                                    animate={{ opacity: 1 }}
                                    className="p-8 text-center text-slate-500 text-sm flex flex-col items-center gap-3"
                                >
                                    <Bell className="w-8 h-8 opacity-20" />
                                    No scheduled reminders for this date
                                </motion.div>
                            ) : (
                                remindersForSelectedDate.map(notif => (
                                    <motion.div
                                        key={notif.id}
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, scale: 0.9 }}
                                        onClick={() => handleEdit(notif)}
                                        className="group cursor-pointer p-4 rounded-xl border border-white/5 bg-slate-900/30 hover:bg-white/5 transition-all flex items-center justify-between"
                                    >
                                        <div className="flex flex-col gap-1">
                                            <h4 className="text-white font-bold text-sm">{notif.title}</h4>
                                            {notif.notes && <p className="text-slate-500 text-[11px] line-clamp-1 italic">{notif.notes}</p>}
                                            <p className="text-blue-400 text-xs font-medium">{notif.time}</p>
                                        </div>
                                        <button
                                            onClick={(e) => handleDelete(notif.id, e)}
                                            className="p-2 text-slate-600 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-all rounded-lg hover:bg-rose-500/10"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </motion.div>
                                ))
                            )
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </div>
    )
}

export default ReminderCalendar
