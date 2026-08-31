export class WebRTCManager {
  private peers: Map<string, RTCPeerConnection> = new Map();
  private dataChannels: Map<string, RTCDataChannel> = new Map();
  private fileChannels: Map<string, RTCDataChannel> = new Map();
  
  private ws: WebSocket;
  
  public onSyncMessage?: (message: Record<string, unknown>) => void;
  public onPeerReady?: (peerId: string) => void;
  public onFileReceive?: (fileData: { name: string; type: string; url: string }) => void;
  public onFileProgress?: (progress: number) => void;

  constructor(ws: WebSocket) {
    this.ws = ws;
  }

  public hasPeer(targetClientId: string) {
    return this.peers.has(targetClientId);
  }

  private getIceServers() {
    return {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    };
  }

  public connectToPeer(targetClientId: string, isInitiator: boolean) {
    if (this.peers.has(targetClientId)) {
      this.peers.get(targetClientId)?.close();
    }

    const pc = new RTCPeerConnection(this.getIceServers());
    this.peers.set(targetClientId, pc);

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.ws.send(JSON.stringify({
          type: 'ice-candidate',
          target: targetClientId,
          candidate: event.candidate
        }));
      }
    };

    if (isInitiator) {
      // create sync channel (udp-like)
      const syncChannel = pc.createDataChannel('sync', { ordered: false, maxRetransmits: 0 });
      this.setupSyncChannel(targetClientId, syncChannel);
      
      // create file channel (tcp-like)
      const fileChannel = pc.createDataChannel('file', { ordered: true });
      this.setupFileChannel(targetClientId, fileChannel);
      
      pc.createOffer().then(offer => {
        return pc.setLocalDescription(offer);
      }).then(() => {
        this.ws.send(JSON.stringify({
          type: 'offer',
          target: targetClientId,
          offer: pc.localDescription
        }));
      }).catch(err => console.error('Error creating offer:', err));
    } else {
      pc.ondatachannel = (event) => {
        if (event.channel.label === 'sync') {
          this.setupSyncChannel(targetClientId, event.channel);
        } else if (event.channel.label === 'file') {
          this.setupFileChannel(targetClientId, event.channel);
        }
      };
    }

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.peers.delete(targetClientId);
        this.dataChannels.delete(targetClientId);
        this.fileChannels.delete(targetClientId);
      }
    };
  }

  private setupSyncChannel(targetClientId: string, channel: RTCDataChannel) {
    this.dataChannels.set(targetClientId, channel);
    channel.onopen = () => {
      if (this.onPeerReady) this.onPeerReady(targetClientId);
    };
    channel.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data) as Record<string, unknown>;
        if (this.onSyncMessage) {
          this.onSyncMessage(message);
        }
      } catch (err) {
        console.error('Failed to parse sync message:', err);
      }
    };
  }

  private incomingFiles: Map<string, {
    name: string;
    type: string;
    size: number;
    receivedBytes: number;
    chunks: Uint8Array[];
  }> = new Map();

  private setupFileChannel(targetClientId: string, channel: RTCDataChannel) {
    this.fileChannels.set(targetClientId, channel);
    channel.binaryType = 'arraybuffer';
    
    channel.onmessage = (event) => {
      if (typeof event.data === 'string') {
        try {
          const meta = JSON.parse(event.data);
          if (meta.type === 'file-start') {
            this.incomingFiles.set(targetClientId, {
              name: meta.name,
              type: meta.fileType,
              size: meta.size,
              receivedBytes: 0,
              chunks: []
            });
            if (this.onFileProgress) this.onFileProgress(0);
          } else if (meta.type === 'file-end') {
            const fileData = this.incomingFiles.get(targetClientId);
            if (fileData) {
              const blob = new Blob(fileData.chunks as BlobPart[], { type: fileData.type });
              const url = URL.createObjectURL(blob);
              if (this.onFileReceive) {
                this.onFileReceive({ name: fileData.name, type: fileData.type, url });
              }
              this.incomingFiles.delete(targetClientId);
            }
          }
        } catch(e) {}
      } else {
        const fileData = this.incomingFiles.get(targetClientId);
        if (fileData) {
          fileData.chunks.push(new Uint8Array(event.data));
          fileData.receivedBytes += event.data.byteLength;
          if (this.onFileProgress && fileData.size > 0) {
            this.onFileProgress(Math.min(100, Math.round((fileData.receivedBytes / fileData.size) * 100)));
          }
        }
      }
    };
  }

  public async handleOffer(senderId: string, offer: RTCSessionDescriptionInit) {
    this.connectToPeer(senderId, false);
    const pc = this.peers.get(senderId);
    if (!pc) return;

    try {
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.ws.send(JSON.stringify({
        type: 'answer',
        target: senderId,
        answer: pc.localDescription
      }));
    } catch (err) {
      console.error('Error handling offer:', err);
    }
  }

  public async handleAnswer(senderId: string, answer: RTCSessionDescriptionInit) {
    const pc = this.peers.get(senderId);
    if (pc) {
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(answer));
      } catch (err) {
        console.error('Error handling answer:', err);
      }
    }
  }

  public async handleIceCandidate(senderId: string, candidate: RTCIceCandidateInit) {
    const pc = this.peers.get(senderId);
    if (pc) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.error('Error handling ice candidate:', err);
      }
    }
  }

  public broadcastSync(message: any) {
    const msgStr = JSON.stringify(message);
    let sentViaRTC = false;
    this.dataChannels.forEach(channel => {
      if (channel.readyState === 'open') {
        channel.send(msgStr);
        sentViaRTC = true;
      }
    });
    return sentViaRTC;
  }

  public async broadcastFile(file: File) {
    const CHUNK_SIZE = 16384; 
    const metaStr = JSON.stringify({
      type: 'file-start',
      name: file.name,
      fileType: file.type,
      size: file.size
    });
    
    const channels = Array.from(this.fileChannels.values()).filter(c => c.readyState === 'open');
    if(channels.length === 0) return false;

    for (const channel of channels) {
      channel.send(metaStr);
      channel.bufferedAmountLowThreshold = 65536;
    }

    const buffer = await file.arrayBuffer();
    let offset = 0;
    
    while (offset < buffer.byteLength) {
      const chunk = buffer.slice(offset, offset + CHUNK_SIZE);
      
      await Promise.all(channels.map(channel => {
        if (channel.bufferedAmount > channel.bufferedAmountLowThreshold) {
          return new Promise<void>(resolve => {
            const listener = () => {
              channel.removeEventListener('bufferedamountlow', listener);
              resolve();
            };
            channel.addEventListener('bufferedamountlow', listener);
          });
        }
        return Promise.resolve();
      }));
      
      channels.forEach(channel => {
        if (channel.readyState === 'open') {
          channel.send(chunk);
        }
      });
      offset += CHUNK_SIZE;
    }
    
    channels.forEach(channel => {
      if (channel.readyState === 'open') {
        channel.send(JSON.stringify({ type: 'file-end' }));
      }
    });

    return true;
  }

  public disconnect(targetClientId: string) {
    const pc = this.peers.get(targetClientId);
    if (pc) {
      pc.close();
      this.peers.delete(targetClientId);
    }
    this.dataChannels.delete(targetClientId);
    this.fileChannels.delete(targetClientId);
    this.incomingFiles.delete(targetClientId);
  }

  public disconnectAll() {
    this.peers.forEach(pc => pc.close());
    this.peers.clear();
    this.dataChannels.clear();
    this.fileChannels.clear();
    this.incomingFiles.clear();
  }
}
