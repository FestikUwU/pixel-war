'use client'

import { useEffect, useState } from 'react'
import { getSupabase } from '@/lib/supabase'

const SIZE = 75

export default function Home() {
    const [pixels, setPixels] = useState<Record<string, string>>({})
    const [color, setColor] = useState('#ff0000')
    const COOLDOWN = 3
    const [cooldown, setCooldown] = useState(0)
    const colors = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#8F00FF', '#FFA500', '#000000', '#ffffff']
    const [scale, setScale] = useState(1)
    const [offset, setOffset] = useState({ x: 0, y: 0 })
    const [isDragging, setIsDragging] = useState(false)
    const [start, setStart] = useState({ x: 0, y: 0 })

    const supabase = getSupabase()

    useEffect(() => {
        loadPixels()

        const channel = supabase
            .channel('pixels')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'pixels'
            }, payload => {

                if (!payload.new) return

                const { x, y, color } = payload.new as any

                setPixels(prev => ({
                    ...prev,
                    [`${x}-${y}`]: color
                }))
            })
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [])

    useEffect(() => {
        if (cooldown <= 0) return

        const interval = setInterval(() => {
            setCooldown(prev => prev - 1)
        }, 1000)

        return () => clearInterval(interval)
    }, [cooldown])

    useEffect(() => {
        const boardSize = SIZE * 10

        setOffset({
            x: window.innerWidth / 2 - boardSize / 2,
            y: window.innerHeight / 2 - boardSize / 2
        })
    }, [])

    const loadPixels = async () => {
        const { data } = await supabase.from('pixels').select('*')
        const map: Record<string, string> = {}
        data?.forEach(p => {
            map[`${p.x}-${p.y}`] = p.color
        })
        setPixels(map)
    }

    const setPixel = async (x: number, y: number) => {
        if (cooldown > 0) return

        setCooldown(COOLDOWN)

        const { data, error } = await supabase
            .from('pixels')
            .upsert({ x, y, color })
            .select()

        console.log('DATA:', data)
        console.log('ERROR:', error)
    }

    const handleWheel = (e: React.WheelEvent) => {
        e.preventDefault()

        const zoomSpeed = 0.1
        const newScale = Math.min(5, Math.max(0.5, scale - e.deltaY * zoomSpeed * 0.01))

        setScale(newScale)
    }

    const handleMouseDown = (e: React.MouseEvent) => {
        setIsDragging(true)
        setStart({ x: e.clientX - offset.x, y: e.clientY - offset.y })
    }

    const handleMouseMove = (e: React.MouseEvent) => {
        if (!isDragging) return

        setOffset({
            x: e.clientX - start.x,
            y: e.clientY - start.y
        })
    }

    const handleMouseUp = () => {
        setIsDragging(false)
    }

    return (
        <div
            style={{
                width: '100vw',
                height: '100vh',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                background: '#333'
            }}
        >
            <div
                style={{
                    position: 'fixed',
                    bottom: 20,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    background: 'rgba(0,0,0,0.7)',
                    color: '#fff',
                    padding: '8px 16px',
                    borderRadius: 8,
                    fontSize: 14,
                    zIndex: 1000
                }}
            >
                {cooldown > 0
                    ? `Cooldown: ${cooldown}s`
                    : 'Ready'}
            </div>
            <div
                style={{
                    position: 'fixed',
                    bottom: 70,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    display: 'flex',
                    gap: 10,
                    background: 'rgba(0,0,0,0.7)',
                    padding: 10,
                    borderRadius: 10,
                    zIndex: 1000
                }}
            >
                {colors.map(c => (
                    <div
                        key={c}
                        onClick={() => setColor(c)}
                        style={{
                            width: 24,
                            height: 24,
                            background: c,
                            borderRadius: '50%',
                            border: color === c ? '2px solid white' : '2px solid transparent',
                            cursor: 'pointer'
                        }}
                    />
                ))}
            </div>

            <div
                onWheel={handleWheel}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                style={{
                    position: 'fixed',
                    inset: 0,
                    overflow: 'hidden',
                    cursor: isDragging ? 'grabbing' : 'grab',
                    background: '#222'
                }}
            >
                <div
                    style={{
                        transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
                        transformOrigin: '0 0'
                    }}
                >
                    {<div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: `repeat(${SIZE}, 10px)`
                        }}
                    >
                        {Array.from({ length: SIZE * SIZE }).map((_, i) => {
                            const x = i % SIZE
                            const y = Math.floor(i / SIZE)
                            const key = `${x}-${y}`

                            return (
                                <div
                                    key={key}
                                    onClick={() => {
                                        if (isDragging) return
                                        setPixel(x, y)
                                    }}
                                    style={{
                                        width: 10,
                                        height: 10,
                                        background: pixels[key] || '#fff',
                                        border: '1px solid #eee',
                                        cursor: cooldown > 0 ? 'not-allowed' : 'pointer',
                                        opacity: cooldown > 0 ? 0.5 : 1
                                    }}
                                />
                            )
                        })}
                    </div>}
                </div>
            </div>
        </div>
    )
}