'use strict';

const store = require('./sessionStore');
const songDrops = require('./songDrops');
const sparkEngine = require('./sparkEngine');

function getShareCard(type, id) {
  switch (type) {
    case 'space': {
      const meta = store.getSessionMeta(id);
      if (!meta) return null;
      return {
        type: 'space',
        id,
        title: `Join ${meta.videoTitle || 'a listening session'} on BEAT-Match`,
        description: `${meta.userCount}/${meta.maxUsers} users listening together`,
        url: `/join/${id}`,
      };
    }
    case 'song-drop': {
      const drop = songDrops.getDrop(id);
      if (!drop) return null;
      return {
        type: 'song-drop',
        id,
        title: `${drop.title} — shared on BEAT-Match`,
        description: `A song drop from ${drop.fromUser || 'Anonymous'}`,
        url: `/drops/${drop.token}`,
      };
    }
    case 'spark': {
      const spark = sparkEngine.getSpark(id);
      if (!spark) return null;
      return {
        type: 'spark',
        id,
        title: 'A musical connection on BEAT-Match!',
        description: `Two music souls matched — vibe score: ${spark.vibeScore || 'unknown'}`,
        url: `/sparks/${id}`,
      };
    }
    default:
      return null;
  }
}

module.exports = { getShareCard };
