import { useCallback, useEffect, useRef, useState } from 'react'

export type RecorderState = 'idle' | 'connecting' | 'recording' | 'stopping'

type ServerMessage =
  | { type: 'ready' | 'done' }
  | { type: 'interim' | 'final'; text: string }
  | { type: 'error'; message: string }

const join = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join(' ')

/** Streams the microphone to the server and collects the transcript. */
export function useRecorder() {
  const [state, setState] = useState<RecorderState>('idle')
  const [text, setText] = useState('')
  const [interim, setInterim] = useState('')
  const [error, setError] = useState('')
  const [seconds, setSeconds] = useState(0)
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null)

  const socket = useRef<WebSocket | null>(null)
  const audio = useRef<{ context: AudioContext; stream: MediaStream; node: AudioWorkletNode } | null>(null)
  const interimRef = useRef('')

  const showInterim = (value: string) => {
    interimRef.current = value
    setInterim(value)
  }

  const releaseMicrophone = useCallback(() => {
    setAnalyser(null)
    if (!audio.current) return
    audio.current.stream.getTracks().forEach((track) => track.stop())
    void audio.current.context.close()
    audio.current = null
  }, [])

  const finish = useCallback(() => {
    releaseMicrophone()
    // keep words that never got a final version
    const leftover = interimRef.current
    if (leftover) setText((current) => join(current, leftover))
    showInterim('')
    socket.current?.close()
    socket.current = null
    setState('idle')
  }, [releaseMicrophone])

  const start = useCallback(async () => {
    setError('')
    setText('')
    showInterim('')
    setSeconds(0)
    setState('connecting')
    try {
      if (!navigator.mediaDevices) throw new Error('The microphone needs HTTPS or localhost')
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      })
      const context = new AudioContext()
      await context.audioWorklet.addModule('/pcm-worklet.js')
      const node = new AudioWorkletNode(context, 'pcm-worklet')
      audio.current = { context, stream, node }

      const protocol = location.protocol === 'https:' ? 'wss' : 'ws'
      const ws = new WebSocket(`${protocol}://${location.host}/ws/transcribe`)
      socket.current = ws

      node.port.onmessage = (event) => {
        if (ws.readyState !== WebSocket.OPEN) return
        if (event.data === 'flushed') ws.send(JSON.stringify({ type: 'stop' }))
        else ws.send(event.data)
      }

      ws.onmessage = (event) => {
        const message: ServerMessage = JSON.parse(event.data)
        if (message.type === 'ready') {
          const source = context.createMediaStreamSource(stream)
          source.connect(node)
          // only drives the on-screen level meter
          const meter = context.createAnalyser()
          meter.fftSize = 1024
          source.connect(meter)
          setAnalyser(meter)
          setState('recording')
        } else if (message.type === 'interim') {
          showInterim(message.text)
        } else if (message.type === 'final') {
          setText((current) => join(current, message.text))
          showInterim('')
        } else if (message.type === 'error') {
          setError(message.message)
        } else {
          finish()
        }
      }

      ws.onclose = () => {
        if (socket.current !== ws) return
        setError((current) => current || 'The connection closed unexpectedly')
        finish()
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not start recording')
      finish()
    }
  }, [finish])

  const stop = useCallback(() => {
    if (!audio.current) return
    setState('stopping')
    // send the last partial chunk, then "stop"; the microphone is released right away
    audio.current.node.port.postMessage('flush')
    audio.current.stream.getTracks().forEach((track) => track.stop())
  }, [])

  const reset = useCallback(() => {
    setText('')
    setError('')
    setSeconds(0)
  }, [])

  useEffect(() => {
    if (state !== 'recording') return
    const timer = setInterval(() => setSeconds((current) => current + 1), 1000)
    return () => clearInterval(timer)
  }, [state])

  useEffect(
    () => () => {
      releaseMicrophone()
      const ws = socket.current
      socket.current = null
      ws?.close()
    },
    [releaseMicrophone],
  )

  return { state, text, setText, interim, error, seconds, analyser, start, stop, reset }
}
