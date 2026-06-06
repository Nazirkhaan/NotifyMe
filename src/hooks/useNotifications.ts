import { useEffect, useCallback, useRef } from 'react'

interface Notification {
    id: string
    title: string
    notes?: string
    time: string
    type: 'health' | 'work' | 'personal'
    active: boolean
    sound: string
    days?: number[]
    actionPath?: string
    repeatValue?: number
    repeatUnit?: 'none' | 'minutes' | 'hours'
    lastTriggered?: number | null
}

interface SoundMap {
    [key: string]: string
}

export const useNotifications = (
    notifications: Notification[], 
    soundMap: SoundMap, 
    selectedTheme: string, 
    isAlert: boolean = false,
    updateNotification?: (id: string, updates: Partial<Notification>) => void
) => {
    const audioRef = useRef<HTMLAudioElement | null>(null)

    const playSound = useCallback((soundName: string) => {
        // soundMap[soundName] can be:
        //   - a data URL (data:audio/...) for user-imported sounds
        //   - a relative path (/sounds/Alarm.mp3) for built-in sounds
        const soundSrc = soundMap[soundName] || `/sounds/${soundName}.mp3`

        console.log(`[Audio] Playing "${soundName}" → ${soundSrc.startsWith('data:') ? '[base64 data URL]' : soundSrc}`)

        // Stop any currently playing audio
        if (audioRef.current) {
            audioRef.current.pause()
            audioRef.current.src = ''
            audioRef.current = null
        }

        try {
            const audio = new Audio(soundSrc)
            audioRef.current = audio

            audio.addEventListener('canplaythrough', () => {
                audio.play().catch(err => {
                    console.error(`[Audio] Play error for "${soundName}":`, err)
                })
            }, { once: true })

            audio.addEventListener('error', () => {
                const code = audio.error?.code
                const codeMap: Record<number, string> = {
                    1: 'Aborted',
                    2: 'Network error',
                    3: 'Decode error',
                    4: 'Source not supported / file not found',
                }
                console.error(`[Audio] Load error for "${soundName}": ${codeMap[code ?? 0] ?? 'Unknown'} (src=${audio.src.slice(0, 80)})`)
            }, { once: true })

            audio.load()
        } catch (e) {
            console.error(`[Audio] Critical failure for "${soundName}":`, e)
        }
    }, [soundMap])

    const checkScheduled = useCallback(() => {
        const now = new Date()
        const currentTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase()
        const currentDay = now.getDay()
        const currentMs = now.getTime()

        notifications.forEach(notif => {
            if (!notif.active) return
            if (notif.days && notif.days.length > 0 && !notif.days.includes(currentDay)) return

            let shouldTrigger = false;

            // 1. Check Exact Time Match
            if (notif.time.toUpperCase() === currentTime) {
                // Prevent duplicate exact-time triggers within the same minute
                // If it has a lastTriggered within the last 60 seconds, skip
                if (!notif.lastTriggered || (currentMs - notif.lastTriggered) > 60000) {
                    shouldTrigger = true;
                }
            } 
            // 2. Check Repeating Interval
            else if (notif.repeatUnit && notif.repeatUnit !== 'none' && notif.repeatValue && notif.lastTriggered) {
                const intervalMs = notif.repeatUnit === 'hours' 
                    ? notif.repeatValue * 60 * 60 * 1000 
                    : notif.repeatValue * 60 * 1000;
                
                if (currentMs - notif.lastTriggered >= intervalMs) {
                    shouldTrigger = true;
                }
            }

            if (!shouldTrigger) return;

            window.electron.send('show-notification', {
                id: notif.id,
                title: notif.title,
                body: notif.notes || `Reminder: ${notif.title} (${notif.time})`,
                silent: true,
                theme: selectedTheme,
                type: notif.type
            })
            playSound(notif.sound)
            
            // Persist the triggered time back to localStorage/state
            if (updateNotification) {
                updateNotification(notif.id, { lastTriggered: currentMs })
            }

            if (notif.actionPath) {
                window.electron.invoke('open-action-path', notif.actionPath)
            }
        })
    }, [notifications, playSound, selectedTheme, updateNotification])

    useEffect(() => {
        if (isAlert) return
        const interval = setInterval(checkScheduled, 15000) // check every 15s to be safe
        return () => clearInterval(interval)
    }, [checkScheduled, isAlert])

    return { playSound }
}
