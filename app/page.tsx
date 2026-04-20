'use client'

import { useEffect, useState } from 'react'
import { getSupabase } from '@/lib/supabase'

const supabase = getSupabase()
const SIZE = 50

export default function Home() {
  const [pixels, setPixels] = useState<Record<string, string>>({})

  useEffect(() => {
    loadPixels()

    const channel = supabase
        .channel('pixels')
        .on('postgres_changes', {
          event: '*',
          schema: 'public',
          table: 'pixels'
        }, payload => {
          const { x, y, color } = payload.new as any
          setPixels(prev => ({ ...prev, [`${x}-${y}`]: color }))
        })
        .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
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
    const color = '#ff0000'
    await supabase.from('pixels').upsert({ x, y, color })
  }

  return (
      <div className="grid" style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${SIZE}, 10px)`
      }}>
        {Array.from({ length: SIZE * SIZE }).map((_, i) => {
          const x = i % SIZE
          const y = Math.floor(i / SIZE)
          const key = `${x}-${y}`

          return (
              <div
                  key={key}
                  onClick={() => setPixel(x, y)}
                  style={{
                    width: 10,
                    height: 10,
                    background: pixels[key] || '#fff',
                    border: '1px solid #eee'
                  }}
              />
          )
        })}
      </div>
  )
}