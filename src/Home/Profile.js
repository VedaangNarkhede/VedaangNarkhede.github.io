import content from './Profile.json';
import {assetUrl} from '../Assets.js';

export const profile = {...content, photo:assetUrl('Home', content.photo)};
