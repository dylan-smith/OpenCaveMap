import { useEffect, useRef, useState } from 'react'
import { carryViewport, fittedViewport } from './viewport'
import type { Viewport, ViewportChange, ViewportFrame } from './viewport'
import {
  landsAtOnce,
  retarget,
  transitionProgress,
  transitionView,
} from './viewportTransition'
import type { ViewportTransition } from './viewportTransition'

// The target view and the view shown, with the frame they were made in, so a resize carries them over to the new one.
type Views = { target: Viewport; shown: Viewport; frame: ViewportFrame }

// A system that asks for reduced motion has every zoom at once. It is read as each step is taken, so a change to it
// applies from the next. Where the environment can't say, as in tests that set no screen, steps are at once too.
function reducedMotion() {
  return (
    typeof window.matchMedia !== 'function' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

// A segment map's viewport over time (see viewportTransition): the target, which the buttons are for, and the view
// shown, which is drawn. step moves the view to a new target over a transition, and show sets it at once. hold says
// whether a gesture is under way, from the press that starts it until its last pointer lifts.
export function useAnimatedViewport(frame: ViewportFrame) {
  const [views, setViews] = useState<Views>({
    target: fittedViewport,
    shown: fittedViewport,
    frame,
  })
  // The views as last set, for the next change to build on before the drawing has been drawn again, as between the
  // events of a fast wheel; the animation frame a transition is waiting for; and whether a gesture is under way.
  const latest = useRef(views)
  const animation = useRef({ id: null as number | null })
  const gesture = useRef(false)

  useEffect(() => {
    const running = animation.current
    return () => {
      if (running.id !== null) {
        cancelAnimationFrame(running.id)
      }
    }
  }, [])

  const put = (next: Views) => {
    latest.current = next
    setViews(next)
  }
  const stop = () => {
    if (animation.current.id !== null) {
      cancelAnimationFrame(animation.current.id)
      animation.current.id = null
    }
  }
  const currentViews = () => {
    const last = latest.current
    return {
      target: carryViewport(last.target, last.frame, frame),
      shown: carryViewport(last.shown, last.frame, frame),
    }
  }
  const run = (transition: ViewportTransition) => {
    const start = performance.now()
    const draw = (time: number) => {
      const progress = transitionProgress(time - start, transition.duration)
      animation.current.id = progress < 1 ? requestAnimationFrame(draw) : null
      put({
        target: transition.to,
        shown: transitionView(transition.from, transition.to, progress),
        frame,
      })
    }
    animation.current.id = requestAnimationFrame(draw)
  }

  return {
    target: carryViewport(views.target, views.frame, frame),
    shown: carryViewport(views.shown, views.frame, frame),
    // A button's press or a wheel's notch: the change is applied to the target, so quick steps add up, and the view
    // shown moves to it from where it is, eased out, or lands at once (see landsAtOnce).
    step: (change: ViewportChange) => {
      const { target, shown } = currentViews()
      const transition = retarget(shown, target, (view) => change(view, frame))
      stop()
      if (landsAtOnce(transition, reducedMotion(), gesture.current)) {
        put({ target: transition.to, shown: transition.to, frame })
        return
      }
      put({ target: transition.to, shown, frame })
      run(transition)
    },
    // Sets the view directly, for a gesture that follows the hand: a drag, or a pinch. It stops any transition, and the
    // change is applied to the view shown at that moment, which becomes both the target and the view shown, with no
    // easing. Each call builds on the last, though the drawing hasn't been drawn again between them, so a gesture can
    // move by what it moved since its last event, or set a view of its own and ignore the one it is given.
    show: (change: ViewportChange) => {
      stop()
      const view = change(currentViews().shown, frame)
      put({ target: view, shown: view, frame })
    },
    hold: (held: boolean) => {
      gesture.current = held
    },
  }
}
