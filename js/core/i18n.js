import {state} from './state.js';
import {de} from '../lang/de.js';
import {en} from '../lang/en.js';
const D={de,en};
export const t=k=>D[state.lang][k]??k;
