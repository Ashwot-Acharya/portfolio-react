import { learn } from './learn.js'
self.onmessage = ({ data }) => self.postMessage(learn(data))
