// Checks a video file and prints every problem in plain words.
//   node scripts/validate.mjs [--video file]
import {isMain, parseArgs} from './lib/args.mjs';
import {ROOT, readVideo} from './lib/project.mjs';
import {validateVideo} from '../src/shared/validate.mjs';

if (isMain(import.meta.url)) {
  try {
    const {video, path} = readVideo(parseArgs().flags.video);
    const {errors, warnings} = validateVideo(video, {root: ROOT});
    warnings.forEach((w) => console.warn(`warning: ${w}`));
    if (errors.length) {
      console.error(`${path} has ${errors.length} problem${errors.length > 1 ? 's' : ''}:`);
      errors.forEach((e) => console.error(`- ${e}`));
      process.exit(1);
    }
    console.log(`${path} is valid: ${video.scenes.length} scenes.`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
