import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

// Turns the browser's recording into the files the demo video is delivered and reviewed as: an MP4 that plays
// everywhere, and a still every two seconds, alone and nine to a sheet, to check the video without watching it. Both
// need ffmpeg on the PATH. Without it the recording is copied out as it is, a WebM, which browsers play.

function ffmpeg(args: string[]) {
  const run = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], {
    encoding: 'utf8',
  })
  if (run.error) {
    return false
  }
  if (run.status !== 0) {
    throw new Error(`ffmpeg failed: ${run.stderr}`)
  }
  return true
}

export function encode(
  recording: string,
  leadInSeconds: number,
  outDir: string,
) {
  const frames = join(outDir, 'frames')
  rmSync(frames, { recursive: true, force: true })
  mkdirSync(frames, { recursive: true })
  const video = join(outDir, 'opencavemap-demo.mp4')
  const encoded = ffmpeg([
    ...['-ss', leadInSeconds.toFixed(2), '-i', recording],
    ...['-c:v', 'libx264', '-preset', 'slow', '-crf', '20'],
    // The pixel format and the faststart flag are what make it play in every browser and player, and from a link.
    ...['-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', video],
  ])
  if (!encoded) {
    const copy = join(outDir, 'opencavemap-demo.webm')
    copyFileSync(recording, copy)
    return { video: copy, frames: undefined }
  }
  ffmpeg([
    ...['-i', video, '-vf', 'fps=1/2,scale=960:-1', '-q:v', '4'],
    join(frames, '%03d.jpg'),
  ])
  ffmpeg([
    ...['-i', video, '-vf', 'fps=1/2,scale=640:-1,tile=3x3', '-q:v', '3'],
    join(frames, 'sheet-%02d.jpg'),
  ])
  return { video, frames }
}
