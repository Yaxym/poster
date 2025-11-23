"use client";

import { useEffect, useMemo, useState } from "react";
import Web3 from "web3";

declare global {
  interface Window {
    ethereum?: any;
  }
}

const CONTRACT_ADDRESS =
  process.env.NEXT_PUBLIC_POSTER_ADDRESS ||
  "0x78f8B8b838756179180B664cd9883293C6783bf8";

// ABI = массив. Без "abi": {...}
const ABI: any[] = [
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "user", type: "address" },
      {
        indexed: false,
        internalType: "string",
        name: "content",
        type: "string",
      },
      { indexed: true, internalType: "string", name: "tag", type: "string" },
    ],
    name: "NewPost",
    type: "event",
  },
  {
    inputs: [
      { internalType: "string", name: "content", type: "string" },
      { internalType: "string", name: "tag", type: "string" },
    ],
    name: "post",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
];

type Post = {
  text: string;
  tag: string;
  author: string;
  txHash?: string;
  blockNumber?: number; // делаем number, чтобы не ловить BigInt-ошибки при сортировке
};

export default function Home() {
  const [web3, setWeb3] = useState<Web3 | null>(null);
  const [contract, setContract] = useState<any>(null);
  const [userAddress, setUserAddress] = useState<string | null>(null);

  const [text, setText] = useState("");
  const [tag, setTag] = useState("");

  const [posts, setPosts] = useState<Post[]>([]);
  const [selectedTag, setSelectedTag] = useState<string>("all");

  const [loadingPosts, setLoadingPosts] = useState(false);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isConnected = !!web3 && !!contract && !!userAddress;

  const handleConnect = async () => {
    try {
      setError(null);
      if (!window.ethereum) {
        setError("MetaMask / EVM wallet не найден. Установи расширение.");
        return;
      }

      const _web3 = new Web3(window.ethereum);

      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts",
      });
      const address = accounts?.[0];
      if (!address) {
        setError("Не удалось получить адрес кошелька.");
        return;
      }

      const _contract = new _web3.eth.Contract(ABI as any, CONTRACT_ADDRESS);

      setWeb3(_web3);
      setContract(_contract);
      setUserAddress(address);
    } catch (e: any) {
      setError(e?.message ?? "Ошибка подключения кошелька");
    }
  };

  const loadPosts = async () => {
    if (!contract) return;
    try {
      setLoadingPosts(true);
      setError(null);

      // 1) Если в контракте есть getPosts() — читаем им
      if (contract.methods?.getPosts) {
        const raw = await contract.methods.getPosts().call();
        const normalized = raw.map((p: any) => ({
          text: p.text ?? p[0] ?? "",
          tag: p.tag ?? p[1] ?? "",
          author: p.author ?? p.user ?? p[2] ?? "",
        }));
        setPosts(normalized);
        return;
      }

      // 2) Если есть postsCount() + posts(i)
      if (contract.methods?.postsCount && contract.methods?.posts) {
        const count = await contract.methods.postsCount().call();
        const n = Number(count);
        const arr: any[] = [];
        for (let i = 0; i < n; i++) {
          const item = await contract.methods.posts(i).call();
          arr.push(item);
        }
        const normalized = arr.map((p: any) => ({
          text: p.text ?? p[0] ?? "",
          tag: p.tag ?? p[1] ?? "",
          author: p.author ?? p.user ?? p[2] ?? "",
        }));
        setPosts(normalized);
        return;
      }

      // 3) Fallback: читаем всё через события NewPost
      const events = await contract.getPastEvents("NewPost", {
        fromBlock: 0,
        toBlock: "latest",
      });

      const mapped: Post[] = events.map((ev: any) => {
        const rv = ev.returnValues || {};

        // ✅ FIX: blockNumber может прийти BigInt -> приводим к number
        const bnRaw = ev.blockNumber;
        const bn =
          bnRaw == null
            ? 0
            : typeof bnRaw === "bigint"
            ? Number(bnRaw)
            : Number(bnRaw);

        return {
          author: rv.user,
          text: rv.content,
          tag: rv.tag,
          txHash: ev.transactionHash,
          blockNumber: bn,
        };
      });

      // свежие сверху (теперь безопасно)
      mapped.sort((a, b) => (b.blockNumber ?? 0) - (a.blockNumber ?? 0));
      setPosts(mapped);
    } catch (e: any) {
      setError(
        "Не удалось загрузить посты. Проверь адрес контракта, ABI и сеть. " +
          (e?.message ?? "")
      );
    } finally {
      setLoadingPosts(false);
    }
  };

  const handlePost = async () => {
    if (!isConnected) {
      setError("Сначала подключи кошелек.");
      return;
    }
    if (!text.trim()) {
      setError("Текст поста не может быть пустым.");
      return;
    }

    try {
      setPosting(true);
      setError(null);

      await contract.methods.post(text.trim(), tag.trim()).send({
        from: userAddress,
      });

      setText("");
      setTag("");

      await loadPosts();
    } catch (e: any) {
      setError(e?.message ?? "Ошибка при отправке поста.");
    } finally {
      setPosting(false);
    }
  };

  useEffect(() => {
    if (contract) loadPosts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contract]);

  const tags = useMemo(() => {
    const s = new Set<string>();
    posts.forEach((p) => {
      if (p.tag && p.tag.trim()) s.add(p.tag.trim());
    });
    return ["all", ...Array.from(s)];
  }, [posts]);

  const filteredPosts = useMemo(() => {
    if (selectedTag === "all") return posts;
    return posts.filter((p) => p.tag === selectedTag);
  }, [posts, selectedTag]);

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-black dark:text-zinc-100">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
        <header className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">Poster dApp</h1>

          {!isConnected ? (
            <button
              onClick={handleConnect}
              className="rounded-xl bg-zinc-900 px-4 py-2 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-black dark:hover:bg-white"
            >
              Connect
            </button>
          ) : (
            <div className="text-sm opacity-80">
              Connected:{" "}
              <span className="font-mono">
                {userAddress?.slice(0, 6)}…{userAddress?.slice(-4)}
              </span>
            </div>
          )}
        </header>

        {/* форма постинга */}
        <section className="rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-900">
          <div className="flex flex-col gap-3">
            <label className="text-sm font-medium">Текст поста</label>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Напиши что-нибудь..."
              className="min-h-[100px] rounded-xl border border-zinc-200 bg-transparent p-3 outline-none focus:ring-2 focus:ring-zinc-400 dark:border-zinc-800"
              disabled={!isConnected || posting}
            />

            <label className="text-sm font-medium">Тег</label>
            <input
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              placeholder="например: news, idea, bug"
              className="rounded-xl border border-zinc-200 bg-transparent p-3 outline-none focus:ring-2 focus:ring-zinc-400 dark:border-zinc-800"
              disabled={!isConnected || posting}
            />

            <button
              onClick={handlePost}
              disabled={!isConnected || posting}
              className="mt-2 self-start rounded-xl bg-emerald-600 px-4 py-2 text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {posting ? "Posting…" : "Post"}
            </button>
          </div>
        </section>

        {/* ошибки */}
        {error && (
          <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-200">
            {error}
          </div>
        )}

        {/* фильтр */}
        <section className="flex flex-wrap items-center gap-2">
          <span className="text-sm opacity-70">Фильтр по тегу:</span>
          {tags.map((t) => (
            <button
              key={t}
              onClick={() => setSelectedTag(t)}
              className={`rounded-full px-3 py-1 text-sm transition ${
                selectedTag === t
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-black"
                  : "bg-zinc-200 text-zinc-800 hover:bg-zinc-300 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              }`}
            >
              {t}
            </button>
          ))}
        </section>

        {/* список постов */}
        <section className="rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">
              Posts ({filteredPosts.length})
            </h2>
            <button
              onClick={loadPosts}
              disabled={!contract || loadingPosts}
              className="text-sm opacity-70 hover:opacity-100 disabled:opacity-40"
            >
              {loadingPosts ? "Loading…" : "Refresh"}
            </button>
          </div>

          {loadingPosts ? (
            <div className="text-sm opacity-70">Загрузка постов…</div>
          ) : filteredPosts.length === 0 ? (
            <div className="text-sm opacity-70">Постов пока нет.</div>
          ) : (
            <ul className="flex flex-col gap-3">
              {filteredPosts.map((p, i) => (
                <li
                  key={`${p.author}-${p.txHash ?? i}`}
                  className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800"
                >
                  <div className="mb-1 text-sm opacity-70">
                    <span className="font-mono">{p.author}</span>
                  </div>
                  <div className="whitespace-pre-wrap">{p.text}</div>
                  {p.tag && (
                    <div className="mt-2 inline-flex rounded-full bg-zinc-200 px-2 py-0.5 text-xs text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100">
                      #{p.tag}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

