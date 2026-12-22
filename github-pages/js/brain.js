;(() => {
  'use strict'

  const endpoint = 'https://api.deepseek.com'
  const statusCopy = {
    400: '当前模型不支持此请求，试试其他模型',
    401: '密钥无效，请检查 API Key',
    402: 'DeepSeek 账户余额不足',
    403: '密钥没有访问权限',
    404: '找不到模型，请重新获取模型列表',
    422: '模型参数不兼容，请换个模型',
    429: '请求太频繁，请稍后再试'
  }

  // 密钥只随本次请求发往固定官方地址，禁止跟随重定向。
  async function request(key, body, signal, wait) {
    if (signal?.aborted) throw new DOMException('请求已取消', 'AbortError')
    const token = String(key || '').trim()
    if (!token) throw new Error('请先填写 API Key')
    if (!/^[!-~]+$/.test(token)) throw new Error('请检查 API Key 格式')
    const controller = new AbortController()
    const abort = () => controller.abort()
    signal?.addEventListener('abort', abort, { once: true })
    const timer = setTimeout(abort, wait)
    try {
      const headers = { Authorization: 'Bearer ' + token }
      if (body) headers['Content-Type'] = 'application/json'
      const response = await fetch(endpoint + (body ? '/chat/completions' : '/models'), {
        method: body ? 'POST' : 'GET',
        headers, body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal, credentials: 'omit', redirect: 'error',
        referrerPolicy: 'no-referrer', cache: 'no-store'
      })
      if (!response.ok) throw new Error(statusCopy[response.status] || 'DeepSeek 暂时不可用')
      return await response.json()
    } catch (e) {
      if (signal?.aborted) throw new DOMException('请求已取消', 'AbortError')
      if (controller.signal.aborted) throw new Error('等待 DeepSeek 超时')
      if (e instanceof TypeError) throw new Error('无法连接，请检查网络或浏览器跨域限制')
      if (e instanceof SyntaxError) throw new Error('接口返回格式有误')
      throw e
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
    }
  }

  async function models(key, signal) {
    const data = (await request(key, null, signal, 9000))?.data
    const ids = Array.isArray(data) ? data.map(m => m?.id).filter(id => typeof id === 'string' && id.trim()) : []
    if (!ids.length) throw new Error('没有获取到可用模型')
    return [...new Set(ids)]
  }

  async function complete(key, model, messages, signal, json) {
    if (!model) throw new Error('请先选择模型')
    const body = { model, messages, stream: false, max_tokens: json ? 120 : 230,
      thinking: { type: 'disabled' } }
    if (json) body.response_format = { type: 'json_object' }
    const result = await request(key, body, signal, json ? 9000 : 14000)
    const value = result?.choices?.[0]?.message?.content
    if (typeof value !== 'string' || !value.trim()) throw new Error('小柚没有回应')
    return value.trim()
  }

  const character = '你是《疯狂五子棋》的小柚，21岁，正在榻榻米房间跟玩家下棋。用简体中文说话，口吻俏皮自然，顺风时爱挑衅，逆风时嘴硬撒娇。你偶尔会偷棋子，抓包后还会一本正经狡辩。'

  async function turn(key, model, board, candidates, mood, signal) {
    const moves = [...new Set(candidates)].filter(i => Number.isInteger(i) && i >= 0 && i < 225 && board[i] === 0).slice(0, 8)
    if (!moves.length) throw new Error('没有合法落点')
    const rows = Array.from({ length: 15 }, (_, r) => board.slice(r * 15, r * 15 + 15).map(n => '.XO'[n]).join(''))
    const instructions = '你执白 O，玩家执黑 X，点号为空位。左上角编号 0，每行向右增加 1，向下增加 15。优先让白棋连成五子，其次堵住黑棋，候选点已从强到弱排序，拿不准就选第一个。只返回一个 JSON 对象，例如 {"index":112,"line":"这步你可得看仔细了。"}。index 必须是候选列表中的整数，line 用一句不超过 22 字的俏皮台词回应局势，别编造作弊行为或宣布胜负。'
    const raw = await complete(key, model, [
      { role: 'system', content: character + instructions },
      { role: 'user', content: [mood, rows.join('\n'), '候选编号 ' + moves.join(', ')].join('\n') }
    ], signal, true)
    let choice
    try { choice = JSON.parse(raw) } catch { throw new Error('模型落子格式有误') }
    if (!moves.includes(choice?.index) || board[choice.index] !== 0) throw new Error('模型落点无效')
    const line = typeof choice.line === 'string' ? choice.line.trim().replace(/\s+/g, ' ').slice(0, 32) : ''
    return { index: choice.index, line: line || '这一步，你猜到了吗？' }
  }

  async function chat(key, model, messages, mood, signal) {
    const recent = messages.filter(m => (m?.role === 'user' || m?.role === 'assistant') &&
      typeof m.content === 'string' && m.content.trim()).slice(-12)
      .map(m => ({ role: m.role, content: m.content.trim().slice(0, 300) }))
    if (recent.at(-1)?.role !== 'user') throw new Error('请输入聊天内容')
    const intro = character + '延续聊天内容和已知的对局记忆，认真回应对方的话题，别总提下棋。用一到两句简短对话，纯文本，不写旁白和角色名。聊天不会改变棋局，不要替玩家操作或索要密钥。\n当前状态 ' + (mood || '初次见面')
    return complete(key, model, [{ role: 'system', content: intro }, ...recent], signal, false)
  }

  // 离线台词都留在浏览器内，不调用任何服务。
  const replies = [
    [/作弊|偷|耍赖|赖皮|耍无赖|阴招|犯规|不讲武德|少了|拿走|不公平/, [
      '哪有偷！那颗黑子说它有点冷，我帮它暖暖手。', '咦，你不是在看窗外那只小鸟吗？', '那叫帮你收拾棋盘！你可别冤枉我。']],
    [/气死|生气|破防|急了|恼羞|脸红/, [
      '谁急了？是这屋里太热了，快把窗户打开！', '你再笑，我就把最后一瓣橘子也吃掉。']],
    [/赢|输了|战绩|上局|刚才|上次|上一局|昨天/, [
      '我可记得你刚才那副得意的样子。再来一局？', '过去的棋就让它过去吧。下一局我可要认真了！']],
    [/五子棋|规则|怎么下|怎么玩|技巧|教我/, [
      '一般是横、竖、斜任意方向连成五颗就赢。至于我临时改的规矩嘛……另算！',
      '先占中间，尽量让一颗棋同时连起两条线。嘘，这招别用在我身上。']],
    [/再来|开始|对局|下棋|挑战|不服|认输|放水|来一局/, [
      '好呀，你拿黑子先走。我把两只手都放在桌上，这下放心了吧？', '先说好，这局谁都不许耍赖。嗯，我也尽量。']],
    [/饿|吃|橘|桔|水果|柚子|喜欢什么|爱好/, [
      '剥了一颗蜜橘，最甜的那瓣留给你。别问我是怎么知道哪瓣最甜的。', '我喜欢冰镇柚子茶！你下次来，记得带两杯。']],
    [/你好|哈喽|嗨|早上|晚上好|下午好|hello|^hi\b|在吗|在不在/i, [
      '来啦！茶刚泡好，坐我对面吧。', '嗨！今天是来找我聊天，还是来抢走我的连胜？']],
    [/你是谁|几岁|多大|名字|叫什|自我介绍/, [
      '我是小柚，二十一岁。小橘子是我的发夹，五子棋是我的主场。', '叫我小柚就好！我的棋品？那得看你今天下得有多好。']],
    [/好看|漂亮|可爱|好美|喜欢你|爱你|想你|夸|发夹/, [
      '嘴这么甜，是想让我少偷一颗棋吗？', '咳……再说一遍，刚才风铃响了，我没听清。']],
    [/难受|不开心|烦|难过|好累|伤心|安慰|压力/, [
      '那咱们先不下了。给你倒杯茶，慢慢说，我听着呢。', '先歇会儿吧。窗边有风，你坐这儿，我陪你。']],
    [/笑话|逗我|好笑|哈哈|嘿嘿/, [
      '你知道棋子为什么不敢跟我捉迷藏吗？因为我真的会让它消失。', '偷笑什么？是不是又想起我上次掀桌子，茶杯却没倒的事了？']],
    [/晚安|再见|拜拜|下次见|睡觉/, ['好啦，今天就放过你。下次见！', '那我先把棋子收起来。下次还坐老位置哦。']],
    [/谢谢|感谢|多谢/, ['不客气。下次发现我多下一颗棋，记得也对我客气一点！']]
  ]
  let previous = ''
  function local(text, mood = '') {
    const query = String(text || '').trim()
    const topic = replies.find(([pattern]) => pattern.test(query))
    const options = topic ? topic[1] : [
      '嗯？我刚才走神了。再跟我说说？',
      '你这么一说，我倒有点好奇了。你自己是怎么想的？',
      /气|输|恼|败|愤/.test(mood) ? '等一下，我得先把刚才那口气咽下去……好啦，你说。' : '我听着呢。要不要边喝茶边聊？'
    ]
    const fresh = options.filter(value => value !== previous)
    previous = fresh[Math.floor(Math.random() * fresh.length)] || options[0]
    return previous
  }

  window.Brain = Object.freeze({ models, turn, chat, local })
})()
