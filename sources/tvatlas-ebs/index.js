(function install(request) {
  "use strict";

  const atlas = "https://tvatlas.app/channel/";
  const broadcast = "https://streams.prd.commavservices.eu/live/";
  const artwork = "https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/main/assets/module-icons/";
  const broadcaster = "https://audiovisual.ec.europa.eu/en/about-ebs";
  const channels = [
    {
      slug: "EbS.be",
      title: "EbS",
      feed: "ebs",
      image: "tvatlas-ebs-channel-v1.png",
      description: "Live EU institutional news, press briefings and events."
    },
    {
      slug: "EbSPlus.be",
      title: "EbS+",
      feed: "ebsplus",
      image: "tvatlas-ebsplus-channel-v1.png",
      description: "A second live channel for coverage of EU institutions and events."
    }
  ];

  function channelRef(channel) {
    return atlas + channel.slug;
  }

  function channelFor(ref) {
    const channel = channels.find(entry => channelRef(entry) === ref);
    if (!channel) throw new Error("Unknown TVAtlas channel");
    return channel;
  }

  function card(channel) {
    const href = channelRef(channel);
    return { id: href, href, title: channel.title, image: artwork + channel.image };
  }

  async function getText(url, accept, limit, label) {
    let response;
    try {
      response = await request(url, { Accept: accept }, "GET", null, {
        followRedirects: false,
        maxBytesHint: limit
      });
    } catch {
      throw new Error(label + " transport unavailable");
    }
    if (!response || !response.status) throw new Error(label + " transport unavailable");
    if (response.status === 429) throw new Error(label + " is rate limited");
    if (!response.ok) throw new Error(label + " returned HTTP " + response.status);
    if (response.finalUrlKnown && response.finalUrl !== url) {
      throw new Error(label + " returned an unexpected redirect");
    }
    if (response.bodyDropped) throw new Error(label + " response exceeded the size limit");
    const text = await response.text();
    if (typeof text !== "string" || !text.trim() || text.length > limit) {
      throw new Error(label + " returned an invalid response");
    }
    return text;
  }

  function resolveManifest(html, channel) {
    const url = channelRef(channel);
    const expected = broadcast + channel.feed + "/index.m3u8";
    const documents = html.matchAll(/<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi);

    for (const [, json] of documents) {
      let data;
      try {
        data = JSON.parse(json);
      } catch {
        continue;
      }

      const entries = Array.isArray(data?.["@graph"]) ? data["@graph"] : [data];
      const video = entries.find(entry =>
        entry?.["@type"] === "VideoObject" && entry.url === url &&
        entry.name === channel.title && entry.isLiveBroadcast === true
      );
      if (!video) continue;
      if (video.contentUrl !== expected) throw new Error("TVAtlas listed an unapproved stream");
      return expected;
    }
    throw new Error("TVAtlas has no matching live channel metadata");
  }

  function supportedMaster(playlist) {
    if (!/^\uFEFF?#EXTM3U\r?\n/.test(playlist) ||
        !/^#EXT-X-STREAM-INF:/m.test(playlist) ||
        /^#EXT-X-(?:SESSION-)?KEY:/m.test(playlist)) return false;

    const variants = playlist.split(/\r?\n/)
      .map(line => line.trim())
      .filter(line => line && !line.startsWith("#") && line !== "\uFEFF#EXTM3U");
    const renditionUris = [...playlist.matchAll(/\bURI="([^"]*)"/g)].map(([, uri]) => uri);
    const localPlaylist = /^(?:[a-z\d][a-z\d._-]*\/)*[a-z\d][a-z\d._-]*\.m3u8$/i;
    return variants.length > 0 && [...variants, ...renditionUris].every(uri => localPlaylist.test(uri));
  }

  globalThis.searchResults = async function (query) {
    if (typeof query !== "string" || query.length > 200) return [];
    const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [];

    return channels.filter(channel => {
      const terms = (channel.title + " " + channel.feed +
        " TVAtlas European Broadcasting Service Europe by Satellite EU " +
        "Belgium English German Deutsch French Français multilingual live TV").toLowerCase();
      return words.every(word => terms.includes(word));
    }).map(card);
  };

  globalThis.extractDetails = async function (itemRef) {
    const channel = channelFor(itemRef);
    return {
      ...card(channel),
      description: channel.description +
        " Audio interpretation depends on the programme.\n\n" +
        "Broadcast © European Union. Source: European Commission Audiovisual Service. " +
        "Directory: TVAtlas. " + broadcaster
    };
  };

  globalThis.extractEpisodes = async function (itemRef) {
    const channel = channelFor(itemRef);
    return [{
      number: 1,
      href: channelRef(channel),
      title: channel.title + " Live",
      subAvailable: false,
      dubAvailable: false
    }];
  };

  globalThis.discoveryHome = async function () {
    return { sections: [{ id: "ebs-live", title: "Live channels", style: "hero", items: channels.map(card) }] };
  };

  globalThis.liveHome = async function () {
    return {
      items: channels.map(channel => ({
        id: channelRef(channel),
        title: channel.title,
        kind: "channel",
        category: "Public affairs"
      }))
    };
  };

  globalThis.extractStreamUrl = async function (episodeHref) {
    const channel = channelFor(episodeHref);
    const html = await getText(channelRef(channel), "text/html", 131072, "TVAtlas");
    const url = resolveManifest(html, channel);
    const master = await getText(url, "application/vnd.apple.mpegurl", 32768, "Broadcaster");
    if (!supportedMaster(master)) {
      throw new Error("Broadcaster did not return a supported HLS master");
    }
    return { url, streamType: "hls", headers: {}, subtitles: [], isLive: true };
  };
})((...args) => fetchv2(...args));
