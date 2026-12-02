import { beforeEach, describe, expect, test } from 'vitest'
import { BlockController, ManifestApp, evaluate, expandBlocks, gridColumns, gridSpan, isVisible, primaryPlayer } from '../src'
import { CallError, FakeCaller } from './fakeCaller'
import { exampleManifest } from './exampleApp'

const isOn = 'com.example.light.ison'
const toggleLight = 'com.example.light.toggle'

describe('runtime', () => {
  const app = new ManifestApp(exampleManifest())
  const block = (id: string) => app.entryScreen!.layout.children.find((c: any) => c.id === id).block

  let caller: FakeCaller
  const controller = (id: string) => new BlockController(block(id), {}, caller.call)

  beforeEach(() => {
    caller = new FakeCaller()
  })

  test('reads the app', () => {
    expect(app.id).toBe('example')
    expect(app.name).toBe('Example')
    expect(app.keyExchange).toBe('com.example.key.exchange')
    expect(app.entryScreen!.title).toBe('Example')
  })

  test('bindings, conditionals and visibility', () => {
    const scope = { state: { lit: true } }
    expect(evaluate({ bind: 'state.lit' }, scope)).toBe(true)
    expect(evaluate({ bind: 'state.missing.deeper' }, scope)).toBeUndefined()
    expect(evaluate({ when: { bind: 'state.lit' }, then: 'a', else: 'b' }, scope)).toBe('a')
    expect(evaluate({ when: { bind: 'state.missing' }, then: 'a', else: 'b' }, scope)).toBe('b')
    expect(evaluate('literal', scope)).toBe('literal')

    const context = { capabilities: { ping: true, light: false } }
    expect(isVisible(undefined, context)).toBe(true)
    expect(isVisible({ bind: 'context.capabilities.ping' }, context)).toBe(true)
    expect(isVisible({ bind: 'context.capabilities.light' }, context)).toBe(false)
    expect(isVisible({ bind: 'context.capabilities.printer' }, context)).toBe(false)
  })

  test('light loads its state, then toggles', async () => {
    const light = controller('light')
    expect(light.eval(light.component.label)).toBe('Turn on')

    void light.mount()
    expect(light.busy).toBe(true)
    expect(caller.calls.map((c) => c.procedure)).toEqual([isOn])
    await caller.respond(isOn, { result: false })
    expect(light.busy).toBe(false)
    expect(light.eval(light.component.label)).toBe('Turn on')
    expect(light.eval(light.component.icon)).toBe('https://example.com/icons/light-off.png')

    void light.activate()
    expect(light.busy).toBe(true)
    // Pressing again while the call is in flight does nothing.
    await light.activate()
    expect(caller.calls.filter((c) => c.procedure === toggleLight)).toHaveLength(1)
    await caller.respond(toggleLight, { result: true })
    expect(light.state.on).toBe(true)
    expect(light.eval(light.component.label)).toBe('Turn off')
    expect(light.eval(light.component.icon)).toBe('https://example.com/icons/light-on.png')
  })

  test('a failed call keeps the state and shows the error', async () => {
    const light = controller('light')
    void light.mount()
    await caller.respond(isOn, { result: true })

    void light.activate()
    await caller.respond(toggleLight, { error: new CallError('wamp.error.operation_failed') })
    expect(light.busy).toBe(false)
    expect(light.state.on).toBe(true)
    expect(light.error).toBeInstanceOf(CallError)
  })

  test('on_error gets the error uri', async () => {
    const b = new BlockController(
      {
        state: { failure: null },
        on_mount: { call: isOn, on_error: { set: { failure: { bind: 'error.uri' } } } },
        component: { type: 'button', label: 'x' },
      },
      {},
      caller.call,
      (e) => (e as CallError).uri,
    )
    void b.mount()
    await caller.respond(isOn, { error: new CallError('wamp.error.no_such_procedure') })
    expect(b.state.failure).toBe('wamp.error.no_such_procedure')
    expect(b.error).toBeNull()
  })

  test('a text block shows its label without calling', async () => {
    const hello = new BlockController(
      { state: { value: 'Hello, world!' }, component: { type: 'text', label: { bind: 'state.value' } } },
      {},
      caller.call,
    )
    await hello.mount()
    expect(hello.eval(hello.component.label)).toBe('Hello, world!')
    expect(caller.calls).toHaveLength(0)
  })

  test('a text block shows what it reads', async () => {
    const host = new BlockController(
      {
        state: { value: null },
        on_mount: { call: 'com.example.hostname', on_result: { set: { value: { bind: 'result' } } } },
        component: { type: 'text', label: { bind: 'state.value' } },
      },
      {},
      caller.call,
    )
    void host.mount()
    await caller.respond('com.example.hostname', { result: 'office-pc' })
    expect(host.eval(host.component.label)).toBe('office-pc')
  })

  test('a slider sets what it is changed to', async () => {
    const read = 'com.example.level.get'
    const set = 'com.example.level.set'
    const level = new BlockController(
      {
        state: { value: null },
        on_mount: { call: read, on_result: { set: { value: { bind: 'result' } } } },
        component: {
          type: 'slider',
          value: { bind: 'state.value' },
          on_change: { call: set, arg: { bind: 'value' }, on_result: { set: { value: { bind: 'result' } } } },
        },
      },
      {},
      caller.call,
    )
    void level.mount()
    await caller.respond(read, { result: 30 })
    expect(level.eval(level.component.value)).toBe(30)

    void level.change(55)
    expect(caller.calls.at(-1)!.procedure).toBe(set)
    expect(caller.calls.at(-1)!.arg).toBe(55)
    // Changing again while the call is in flight does nothing.
    await level.change(70)
    expect(caller.calls.filter((c) => c.procedure === set)).toHaveLength(1)
    await caller.respond(set, { result: 55 })
    expect(level.state.value).toBe(55)
  })

  test('primaryPlayer picks the playing player, then a paused one', () => {
    expect(primaryPlayer(null)).toBeUndefined()
    expect(primaryPlayer({})).toBeUndefined()
    const players: Record<string, unknown> = {
      'org.mpris.MediaPlayer2.stopped': { playback_status: 'Stopped', title: 'Old' },
      'org.mpris.MediaPlayer2.paused': { playback_status: 'Paused', title: 'Later' },
      'org.mpris.MediaPlayer2.playing': { playback_status: 'Playing', title: 'Now' },
    }
    expect(primaryPlayer(players)!.name).toBe('org.mpris.MediaPlayer2.playing')
    delete players['org.mpris.MediaPlayer2.playing']
    expect(primaryPlayer(players)!.name).toBe('org.mpris.MediaPlayer2.paused')
    // On a tie, the player last acted on stays chosen.
    players['org.mpris.MediaPlayer2.other'] = { playback_status: 'Paused', title: 'Other' }
    expect(primaryPlayer(players, 'org.mpris.MediaPlayer2.other')!.name).toBe('org.mpris.MediaPlayer2.other')
  })

  test('media acts on the primary player, then reads the players again', async () => {
    const players = 'com.example.mpris.players'
    const next = 'com.example.mpris.next'
    const app = expandBlocks({
      media: {
        include: 'app-engine/blocks/media.yaml',
        players,
        previous: 'com.example.mpris.previous',
        play_pause: 'com.example.mpris.playpause',
        next,
      },
    })
    const media = new BlockController(app.media.block, {}, caller.call)
    void media.mount()
    await caller.respond(players, { result: { spotify: { playback_status: 'Playing', title: 'Song' } } })
    const player = primaryPlayer(media.eval(media.component.players))!
    expect(player.name).toBe('spotify')

    void media.act('on_next', { player: player.name })
    expect(caller.calls.at(-1)!.procedure).toBe(next)
    expect(caller.calls.at(-1)!.arg).toBe('spotify')
    await caller.respond(next)
    expect(caller.calls.at(-1)!.procedure).toBe(players)
    await caller.respond(players, { result: { spotify: { playback_status: 'Playing', title: 'Next song' } } })
    expect(primaryPlayer(media.state.players)!.info.title).toBe('Next song')
    expect(media.state.player).toBe('spotify')

    // With no player known, the controls act on every player.
    void media.act('on_next', { player: undefined })
    expect(caller.calls.at(-1)!.arg).toBeUndefined()
  })

  test('a refresh keeps the block usable', async () => {
    const read = 'com.example.level.get'
    const level = new BlockController(
      {
        state: { value: null },
        on_mount: { call: read, on_result: { set: { value: { bind: 'result' } } } },
        refresh: 0.01,
        component: { type: 'text' },
      },
      {},
      caller.call,
    )
    void level.mount()
    await caller.respond(read, { result: 1 })
    await new Promise((resolve) => setTimeout(resolve, 30))
    // The refresh is in flight, yet the block isn't busy, and no second refresh starts.
    expect(caller.calls.filter((c) => c.procedure === read)).toHaveLength(2)
    expect(level.busy).toBe(false)
    await caller.respond(read, { result: 2 })
    expect(level.state.value).toBe(2)
    level.dispose()
  })

  test('layout numbers are read leniently', () => {
    expect(gridColumns(3)).toBe(3)
    expect(gridColumns('4')).toBe(4)
    expect(gridColumns(undefined)).toBe(2)
    expect(gridColumns(9)).toBe(6)
    expect(gridColumns(0)).toBe(1)
    expect(gridColumns('wide')).toBe(2)
    expect(gridSpan(2, 3)).toBe(2)
    expect(gridSpan('2', 3)).toBe(2)
    expect(gridSpan(5, 3)).toBe(3)
    expect(gridSpan(0, 3)).toBe(1)
    expect(gridSpan(Infinity, 3)).toBe(1)
    expect(gridSpan(undefined, 3)).toBe(1)
  })

  test('ignores responses after unmount', async () => {
    const light = controller('light')
    void light.mount()
    light.dispose()
    await caller.respond(isOn, { result: true })
    expect(light.state.on).toBe(false)
  })
})
