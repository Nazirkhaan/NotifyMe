import { useState, useEffect, useCallback, useRef } from 'react'
import { format } from 'date-fns'

export interface CalendarNotification {
    id: string
    title: string
    notes?: string
    date: string // YYYY-MM-DD
    time: string // HH:MM AM/PM
    type: 'health' | 'work' | 'personal'
    active: boolean
    sound: string
    timezone: string
    actionPath?: string
    repeatValue?: number
    repeatUnit?: 'none' | 'minutes' | 'hours'
    lastTriggered?: number | null
}

export const useCalendarReminders = (
    playSound: (soundName: string) => void,
    selectedTheme: string
) => {
    const [calendarReminders, setCalendarReminders] = useState<CalendarNotification[]>([])

    // Load from localStorage on mount
    useEffect(() => {
        const saved = localStorage.getItem('calendarReminders')
        if (saved) {
            try {
                setCalendarReminders(JSON.parse(saved))
            } catch (e) {
                console.error('Failed to parse calendarReminders', e)
            }
        }
    }, [])

    // Save to localStorage on change
    useEffect(() => {
        localStorage.setItem('calendarReminders', JSON.stringify(calendarReminders))
    }, [calendarReminders])

    const updateCalendarReminder = useCallback((id: string, updates: Partial<CalendarNotification>) => {
        setCalendarReminders(prev => prev.map(n => n.id === id ? { ...n, ...updates } : n))
    }, [])

    const checkScheduled = useCallback(() => {
        const now = new Date()
        const currentDateStr = format(now, 'yyyy-MM-dd')
        const currentTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase()
        const currentMs = now.getTime()

        calendarReminders.forEach(notif => {
            if (!notif.active) return
            
            // Only trigger if the date has arrived or passed if repeating
            let shouldTrigger = false;

            // Date match logic
            if (notif.date === currentDateStr) {
                // 1. Check exact time match
                if (notif.time.toUpperCase() === currentTime) {
                    if (!notif.lastTriggered || (currentMs - notif.lastTriggered) > 60000) {
                        shouldTrigger = true;
                    }
                }
            }

            // 2. Check Repeating Interval (if date has arrived or passed, and interval criteria met)
            if (notif.repeatUnit && notif.repeatUnit !== 'none' && notif.repeatValue && notif.lastTriggered) {
                // Determine if we are on or past the initial scheduled date
                const scheduledDateTime = new Date(`${notif.date} ${notif.time}`).getTime()
                if (currentMs >= scheduledDateTime) {
                    const intervalMs = notif.repeatUnit === 'hours' 
                        ? notif.repeatValue * 60 * 60 * 1000 
                        : notif.repeatValue * 60 * 1000;
                    
                    if (currentMs - notif.lastTriggered >= intervalMs) {
                        shouldTrigger = true;
                    }
                }
            }

            if (!shouldTrigger) return;

            // Trigger the notification
            window.electron.send('show-notification', {
                id: notif.id,
                title: notif.title,
                body: notif.notes || `Calendar Reminder: ${notif.title} (${notif.time})`,
                silent: true,
                theme: selectedTheme,
                type: notif.type
            })
            playSound(notif.sound)
            
            // Persist the triggered time back to localStorage/state
            setCalendarReminders(prev => prev.map(n => n.id === notif.id ? { ...n, lastTriggered: currentMs } : n))

            if (notif.actionPath) {
                window.electron.invoke('open-action-path', notif.actionPath)
            }
        })
    }, [calendarReminders, playSound, selectedTheme])

    useEffect(() => {
        const interval = setInterval(checkScheduled, 30000) // check every 30 seconds
        return () => clearInterval(interval)
    }, [checkScheduled])

    return {
        calendarReminders,
        setCalendarReminders,
        updateCalendarReminder
    }
}
