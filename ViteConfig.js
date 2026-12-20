import {plainProse} from './src/Prose.js';
import {readFileSync} from 'node:fs';

const profileFile = new URL('./src/Home/Profile.json', import.meta.url);
const entities = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};

function escape(value) {
  return value.replace(/[&<>"']/g, character => entities[character]);
}

export default {
  plugins:[{
    name:'profile-metadata',
    transformIndexHtml(html) {
      const profile = JSON.parse(readFileSync(profileFile, 'utf8'));
      const title = profile.name + ' · Engineering portfolio';
      const contacts = profile.contacts.filter(contact => /^(https:\/\/|mailto:)/i.test(contact.href));
      const anchors = contacts.map(contact => '<a href="' + escape(contact.href) + '">' + escape(contact.label) + '</a>');
      const slots = {ProfileTitle:escape(title), ProfileSummary:escape(plainProse(profile.summary)), ProfileContacts:anchors.join(' · ')};
      return html.replace(/\{\{(ProfileTitle|ProfileSummary|ProfileContacts)\}\}/g, (_, key) => slots[key]);
    }
  }]
};
