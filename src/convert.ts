
import ffmpegPath from 'ffmpeg-static';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export interface SoundSticker {
  sticker: Buffer;
  audio: Buffer;
}

function runFFmpeg(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!ffmpegPath) {
      reject(new Error('FFmpeg não encontrado.'));
      return;
    }

    const process = spawn(ffmpegPath, args);
    let error = '';

    process.stderr.on('data', (data) => {
      error += data.toString();
    });

    process.on('error', reject);

    process.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Erro FFmpeg: ${error.slice(-1500)}`));
    });
  });
}

export async function convertVideoToSoundSticker(
  video: Buffer
): Promise<SoundSticker> {
  const folder = await mkdtemp(join(tmpdir(), 'wavix-'));

  const input = join(folder, 'input.mp4');
  const stickerPath = join(folder, 'sticker.webp');
  const audioPath = join(folder, 'audio.ogg');

  try {
    await writeFile(input, video);

    await Promise.all([
      runFFmpeg([
        '-y', '-i', input,
        '-t', '10',
        '-an',
        '-vf',
        'fps=15,scale=512:512:force_original_aspect_ratio=increase,crop=512:512',
        '-c:v', 'libwebp_anim',
        '-loop', '0',
        '-q:v', '55',
        '-compression_level', '4',
        '-f', 'webp',
        stickerPath
      ]),
      runFFmpeg([
        '-y', '-i', input,
        '-t', '10',
        '-vn',
        '-ac', '1',
        '-ar', '48000',
        '-c:a', 'libopus',
        '-b:a', '32k',
        '-f', 'ogg',
        audioPath
      ])
    ]);

    const [sticker, audio] = await Promise.all([
      readFile(stickerPath),
      readFile(audioPath)
    ]);

    if (!sticker.length || !audio.length) {
      throw new Error('A conversão gerou um arquivo vazio.');
    }

    return { sticker, audio };
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
