import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

const children = JSON.parse(fs.readFileSync('./children_data.json', 'utf8').replace(/\uFEFF/, ''));

const { error } = await supabase.from('noel_enfants').upsert(children);
if (error) {
  console.error('? Erreur import :', error);
} else {
  console.log('? ' + children.length + ' enfants importés dans Supabase !');
}
