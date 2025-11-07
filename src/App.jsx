import './index.css'; 
import React, { useMemo, useState, useEffect } from 'react';

// --- 1. ИМПОРТЫ SOLANA (WEB3) ---
import { ConnectionProvider, WalletProvider, useWallet } from '@solana/wallet-adapter-react'; 
import { WalletAdapterNetwork } from '@solana/wallet-adapter-base';
import { WalletModalProvider, WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import { PhantomWalletAdapter, SolflareWalletAdapter } from '@solana/wallet-adapter-wallets';
import { clusterApiUrl, Connection, LAMPORTS_PER_SOL } from '@solana/web3.js';

// --- КОНСТАНТЫ И НАСТРОЙКИ ---
const network = WalletAdapterNetwork.Devnet;
const endpoint = clusterApiUrl(network);

// --- 2. ГЛАВНЫЙ КОМПОНЕНТ (Точка входа) ---
function App() {
  return (
    <Context>
      <Content />
    </Context>
  );
}
export default App;

// --- 3. КОНТЕКСТ (Настройки кошельков и сети) ---
const Context = ({ children }) => {
  const wallets = useMemo(
    () => [new PhantomWalletAdapter(), new SolflareWalletAdapter()],
    [network]
  );

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>
          {children}
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
};


// --- 4. КОНТЕНТ (ВАШ САЙТ) ---
const Content = () => {
  const wallet = useWallet();

  // Состояния для UI
  const [activeTab, setActiveTab] = useState(1);
  const [balance, setBalance] = useState(null);

  // Состояния для Генератора
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('realistic');
  const [size, setSize] = useState('1024');
  const [generatedImageUrl, setGeneratedImageUrl] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStats, setGenerationStats] = useState(null);

  // --- ЛОКАЛЬНОЕ СОСТОЯНИЕ ХРАНИЛИЩА ---
  const [nfts, setNfts] = useState([]);
  const [sold, setSold] = useState([]);
  const [volume, setVolume] = useState(0);

  const [nftName, setNftName] = useState('');
  const [nftDesc, setNftDesc] = useState('');
  const [nftPrice, setNftPrice] = useState(1.0); 
  const [nftRoyalty, setNftRoyalty] = useState(5);
  const [isMinting, setIsMinting] = useState(false);
  const [lastMintedSig, setLastMintedSig] = useState(null);
  // --- КОНЕЦ ЛОКАЛЬНОГО СОСТОЯНИЯ ---

  // --- СОСТОЯНИЯ МОДАЛЬНОГО ОКНА ---
  const [showModal, setShowModal] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalMessage, setModalMessage] = useState('');
  const [modalAction, setModalAction] = useState(null); // Функция, которая будет выполнена при подтверждении
  const [modalType, setModalType] = useState('info'); // 'info', 'confirm', 'success'
  // --- КОНЕЦ СОСТОЯНИЙ МОДАЛЬНОГО ОКНА ---
  
  const currentWalletAddress = wallet.publicKey ? wallet.publicKey.toBase58() : 'Anonymous';

  // --- ЛОГИКА LOCAL STORAGE ---
  const saveAllData = (newNfts, newSold, newVolume) => {
    try {
      localStorage.setItem('nftData', JSON.stringify({ nfts: newNfts, sold: newSold, volume: newVolume }));
      setNfts(newNfts);
      setSold(newSold);
      setVolume(newVolume);
    } catch(e) { console.error('Ошибка сохранения:', e); }
  };

  // Загрузка данных при старте
  useEffect(() => {
    try {
      const saved = localStorage.getItem('nftData');
      if (saved) {
        const data = JSON.parse(saved);
        setNfts(data.nfts || []);
        setSold(data.sold || []);
        setVolume(data.volume || 0);
      }
    } catch(e) { console.error('Ошибка загрузки:', e); }
  }, []); // Запускается один раз при монтировании

  // --- ПОЛУЧЕНИЕ БАЛАНСА ---
  React.useEffect(() => {
    if (wallet.connected && wallet.publicKey) {
      const connection = new Connection(endpoint); 
      connection.getBalance(wallet.publicKey).then(balanceLamports => {
        setBalance(balanceLamports / LAMPORTS_PER_SOL);
      }).catch(err => {
        console.error("Ошибка получения баланса:", err);
        setBalance(0);
      });
    } else {
      setBalance(null);
    }
  }, [wallet.connected, wallet.publicKey]);

  // --- ФУНКЦИЯ ГЕНЕРАЦИИ ---
  const generateArt = async () => {
    if (!prompt.trim()) {
      alert('Введите описание изображения!');
      return;
    }

    setIsGenerating(true);
    setGeneratedImageUrl(null);
    setGenerationStats(null);
    document.getElementById('mintBox').style.display = 'none'; 
    
    const stylesMap = {
      realistic: 'photorealistic, highly detailed',
      anime: 'anime style, manga',
      cyberpunk: 'cyberpunk style, neon lights',
      fantasy: 'fantasy art, magical',
      abstract: 'abstract art'
    };
    const lang = /[а-яА-ЯЁё]/.test(prompt) ? 'Русский' : 'English';
    const fullPrompt = prompt + ', ' + stylesMap[style] + ', masterpiece, best quality';
    const imageUrl = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(fullPrompt) + `?width=${size}&height=${size}&nologo=true&model=flux&seed=` + Date.now();
    
    const startTime = Date.now();
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = imageUrl;

    img.onload = () => {
      setGeneratedImageUrl(imageUrl);
      setIsGenerating(false);
      
      setGenerationStats({
        size: `${size}x${size} px`,
        time: `${((Date.now() - startTime) / 1000).toFixed(1)} сек`,
        lang: lang,
        style: style
      });

      setNftName(`AI Art - ${prompt.slice(0, 20)}...`);
      setNftDesc(prompt);
      document.getElementById('mintBox').style.display = 'block';
    };
    img.onerror = () => {
      // Заменяем alert на модальное окно
      setModalType('info');
      setModalTitle('Ошибка генерации');
      setModalMessage('Не удалось загрузить изображение. Пожалуйста, попробуйте изменить промпт.');
      setShowModal(true);
      setIsGenerating(false);
    };
  };

  // --- ФУНКЦИЯ МИНТИНГА (СОХРАНЕНИЕ В LStorage) ---
  const mintNFT = async () => {
    if (!generatedImageUrl) {
      // Этот alert можно оставить, так как кнопка не должна быть видна
      return;
    }

    const newNft = {
      id: Date.now(),
      name: nftName.trim(),
      desc: nftDesc.trim(),
      price: nftPrice,
      royalty: nftRoyalty,
      img: generatedImageUrl,
      owner: currentWalletAddress,
      creator: currentWalletAddress,
      sale: false
    };

    if (!newNft.name) {
      setModalType('info');
      setModalTitle('Ошибка ввода');
      setModalMessage('Введите название NFT!');
      setShowModal(true);
      return;
    }
    
    // 1. Имитация транзакции
    setShowModal(false); // Закрываем любое предыдущее
    setModalType('transaction');
    setModalTitle('Создание NFT (имитация транзакции)');
    setModalMessage(`Для создания NFT "${newNft.name}" на Solana требуется подтверждение в вашем кошельке.`);
    setModalAction(() => () => {
        // Логика, которая выполняется после "подтверждения" в модальном окне
        const newNfts = [...nfts, newNft];
        saveAllData(newNfts, sold, volume);
        
        // Сброс формы генерации
        setGeneratedImageUrl(null);
        setPrompt('');
        document.getElementById('mintBox').style.display = 'none';
        
        // Показываем окно успеха
        setModalType('success');
        setModalTitle('Успех!');
        setModalMessage(`NFT "${newNft.name}" успешно создан в вашей коллекции!`);
        setShowModal(true);
        setActiveTab(2); // Переходим в коллекцию
    });
    setShowModal(true);
  };

  // --- ФУНКЦИИ УПРАВЛЕНИЯ КОЛЛЕКЦИЕЙ ---

  const toggleSale = (id) => {
    const nft = nfts.find(n => n.id === id);
    if (!nft) return;

    const action = nft.sale ? 'Снять с продажи' : 'Выставить на продажу';
    const message = nft.sale 
        ? `Вы уверены, что хотите снять NFT "${nft.name}" с продажи?`
        : `Вы уверены, что хотите выставить NFT "${nft.name}" на продажу за ${nft.price} SOL?`;

    // Показываем модальное окно подтверждения
    setModalType('confirm');
    setModalTitle(action);
    setModalMessage(message);
    setModalAction(() => () => {
        // Имитация транзакции
        setModalType('transaction');
        setModalTitle(action + ' (имитация транзакции)');
        setModalMessage(`Требуется подтверждение в кошельке для изменения статуса NFT "${nft.name}".`);
        setModalAction(() => () => {
            // Логика, которая выполняется после "подтверждения"
            const newNfts = nfts.map(n => 
              n.id === id ? { ...n, sale: !n.sale } : n
            );
            saveAllData(newNfts, sold, volume);
            
            // Показываем окно успеха
            setModalType('success');
            setModalTitle('Успех!');
            setModalMessage(`Статус NFT "${nft.name}" успешно изменен.`);
            setShowModal(true);
        });
        setShowModal(true);
    });
    setShowModal(true);
  };

  const deleteNFT = (id) => {
    const nft = nfts.find(n => n.id === id);
    if (!nft) return;

    setModalType('confirm');
    setModalTitle('Удаление NFT');
    setModalMessage(`Вы уверены, что хотите навсегда удалить NFT "${nft.name}" из коллекции?`);
    setModalAction(() => () => {
        // Логика, которая выполняется после "подтверждения"
        const newNfts = nfts.filter(n => n.id !== id);
        saveAllData(newNfts, sold, volume);
        
        setModalType('success');
        setModalTitle('Успех!');
        setModalMessage(`NFT "${nft.name}" удалён.`);
        setShowModal(true);
    });
    setShowModal(true);
  };

  const buyNFT = (id, price, owner) => {
    if (!wallet.connected) {
      // Этот alert можно оставить, WalletMultiButton сам справится
      alert('Подключите кошелёк для покупки!');
      return;
    }
    
    // Имитация баланса и цены
    const currentBalance = balance || 0;
    const nft = nfts.find(n => n.id === id);

    if (currentBalance < price) {
      setModalType('info');
      setModalTitle('Недостаточно средств');
      setModalMessage(`Для покупки NFT "${nft.name}" требуется ${price} SOL. Ваш текущий баланс: ${currentBalance.toFixed(4)} SOL.`);
      setShowModal(true);
      return;
    }
    
    // Показываем модальное окно подтверждения
    setModalType('confirm');
    setModalTitle('Подтверждение покупки');
    setModalMessage(`Вы уверены, что хотите купить NFT "${nft.name}" за ${price} SOL?`);
    setModalAction(() => () => {
        // Имитация транзакции покупки
        setModalType('transaction');
        setModalTitle('Покупка NFT (имитация транзакции)');
        setModalMessage(`Требуется подтверждение в кошельке для покупки NFT "${nft.name}".`);
        setModalAction(() => () => {
            // 1. Переводим NFT новому владельцу
            const newNfts = nfts.map(n => 
              n.id === id ? { ...n, owner: currentWalletAddress, sale: false } : n
            );

            // 2. Обновляем статистику продаж
            const newSold = [...sold, { id: Date.now(), nftId: id, price, buyer: currentWalletAddress, seller: owner }];
            const newVolume = volume + price;
            
            // 3. Обновляем баланс покупателя (имитация)
            setBalance(currentBalance - price);

            saveAllData(newNfts, newSold, newVolume);
            
            // Показываем окно успеха
            setModalType('success');
            setModalTitle('Поздравляем с покупкой!');
            setModalMessage(`Вы успешно купили NFT "${nft.name}"!`);
            setShowModal(true);
            setActiveTab(2); // Переходим в коллекцию
        });
        setShowModal(true);
    });
    setShowModal(true);
  };


  // --- РЕНДЕРИНГ ЭЛЕМЕНТОВ КОЛЛЕКЦИИ/МАРКЕТПЛЕЙСА ---

  const renderNFTCard = (nft, isMarket, index) => {
    const isOwner = nft.owner === currentWalletAddress;
    const isCreator = nft.creator === currentWalletAddress;
    
    return (
      <div key={nft.id} className={`bg-white/10 backdrop-blur-xl rounded-2xl overflow-hidden border ${isMarket ? 'border-2 border-green-500/50 hover:border-green-500' : 'border-white/20 hover:border-purple-500'} transition shadow-xl`}>
        <div className="aspect-square overflow-hidden">
          <img src={nft.img} className="w-full h-full object-cover" alt={nft.name} />
        </div>
        <div className="p-4">
          <h3 className="font-bold text-lg mb-2 truncate">{nft.name}</h3>
          <p className="text-sm text-gray-400 mb-3 truncate">{nft.desc}</p>
          <div className="flex justify-between items-center mb-3">
            <div><p className="text-xs text-gray-400">Цена</p><p className={`font-bold ${isMarket ? 'text-green-400 text-xl' : 'text-purple-400 text-lg'}`}>{nft.price} SOL</p></div>
            <div><p className="text-xs text-gray-400">Роялти</p><p className={`font-bold ${isCreator ? 'text-green-400' : 'text-purple-400'}`}>{nft.royalty}%</p></div>
          </div>
          
          <p className="text-xs text-gray-500 mb-3">
            {isMarket ? `Продавец: ${nft.owner.slice(0,4)}...${nft.owner.slice(-4)}` : `Владелец: ${nft.owner.slice(0,4)}...${nft.owner.slice(-4)}`}
          </p>

          {/* Кнопки для Коллекции */}
          {!isMarket && isOwner && (
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => toggleSale(nft.id)} className="bg-blue-600/80 hover:bg-blue-600 py-2 rounded-lg text-sm font-semibold transition">
                {nft.sale ? 'Снять' : 'Продать'}
              </button>
              <button onClick={() => deleteNFT(nft.id)} className="bg-red-600/80 hover:bg-red-600 py-2 rounded-lg text-sm font-semibold transition">
                Удалить
              </button>
            </div>
          )}

          {/* Кнопки для Маркетплейса */}
          {isMarket && (
            !wallet.connected ? (
              <WalletMultiButton className="w-full justify-center bg-purple-600 hover:bg-purple-700 py-3 rounded-lg font-bold transition">Подключить кошелёк</WalletMultiButton>
            ) : isOwner ? (
              <button disabled className="w-full bg-gray-600 text-gray-400 py-3 rounded-lg font-bold cursor-not-allowed">Ваш NFT</button>
            ) : (
              <button onClick={() => buyNFT(nft.id, nft.price, nft.owner)} className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 py-3 rounded-lg font-bold transition">
                Купить NFT
              </button>
            )
          )}
        </div>
      </div>
    );
  };
  
  // Фильтрация NFT для Маркетплейса
  const marketNfts = useMemo(() => nfts.filter(nft => nft.sale), [nfts]);
  
  // Обновление статистики для шапки
  const userCreated = useMemo(() => nfts.filter(n => n.creator === currentWalletAddress).length, [nfts, currentWalletAddress]);
  const userSold = useMemo(() => sold.filter(s => s.seller === currentWalletAddress).length, [sold, currentWalletAddress]);

  // --- КОМПОНЕНТ МОДАЛЬНОГО ОКНА ---
  const TransactionModal = () => {
    if (!showModal) return null;

    let icon, bgColor, actionButton;

    // Стилизация иконок и кнопок
    if (modalType === 'info') {
      icon = <div className="text-5xl mb-4 text-purple-400">💡</div>;
      bgColor = 'bg-slate-800 border-purple-500';
      actionButton = <button onClick={() => setShowModal(false)} className="w-full bg-purple-600 hover:bg-purple-700 py-3 rounded-xl font-bold transition">Закрыть</button>;
    } else if (modalType === 'confirm') {
      icon = <div className="text-5xl mb-4 text-yellow-400">⚠️</div>;
      bgColor = 'bg-slate-800 border-yellow-500';
      actionButton = (
        <div className="flex gap-4">
          <button onClick={() => setShowModal(false)} className="w-1/2 bg-gray-600 hover:bg-gray-700 py-3 rounded-xl font-bold transition">Отмена</button>
          <button onClick={() => { setShowModal(false); if (modalAction) modalAction(); }} className="w-1/2 bg-green-600 hover:bg-green-700 py-3 rounded-xl font-bold transition">Подтвердить</button>
        </div>
      );
    } else if (modalType === 'success') {
      icon = <div className="text-5xl mb-4 text-green-400">✅</div>;
      bgColor = 'bg-slate-800 border-green-500';
      actionButton = <button onClick={() => setShowModal(false)} className="w-full bg-green-600 hover:bg-green-700 py-3 rounded-xl font-bold transition">Готово</button>;
    } else if (modalType === 'transaction') {
        icon = <div className="text-5xl mb-4 text-blue-400 animate-pulse">⚙️</div>;
        bgColor = 'bg-slate-800 border-blue-500';
        actionButton = (
            <div className="flex flex-col items-center">
                <button onClick={() => { setShowModal(false); if (modalAction) modalAction(); }} className="w-full bg-blue-600 hover:bg-blue-700 py-3 rounded-xl font-bold transition">
                    Имитировать Подтверждение в Кошельке
                </button>
                <p className="text-xs text-gray-400 mt-2">В реальном dApp здесь откроется ваш Phantom/Solflare.</p>
            </div>
        );
    }

    return (
      <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
        <div className={`bg-slate-900/90 backdrop-blur-lg rounded-2xl p-6 w-full max-w-sm border-2 ${bgColor} shadow-2xl transform transition-all`}>
          <div className="text-center">
            {icon}
            <h3 className="text-2xl font-bold mb-2 text-white">{modalTitle}</h3>
            <p className="text-gray-300 mb-6">{modalMessage}</p>
            {actionButton}
          </div>
        </div>
      </div>
    );
  };


  // --- ВАШ HTML-КОД ---
  return (
    <div className="bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 text-white min-h-screen"> 
      <div className="container mx-auto px-4 py-6 max-w-7xl">

        <header className="mb-8">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl flex items-center justify-center text-3xl shadow-lg">
                ✨
              </div>
              <div>
                <h1 className="text-4xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">AI NFT Studio</h1>
                <p className="text-purple-300 text-sm">Платформа для создания NFT на Solana</p>
              </div>
            </div>
            <WalletMultiButton />
          </div>

          {wallet.connected && (
            <div id="walletInfo" className="mt-4 bg-green-500/20 border border-green-500/50 rounded-xl p-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm">Адрес: 
                    <span id="walletAddr" className="font-mono text-green-300 ml-2">
                      {currentWalletAddress.slice(0, 4)}...{currentWalletAddress.slice(-4)}
                    </span>
                  </p>
                  <p className="text-sm">Баланс: 
                    <span id="balance" className="text-green-300 font-bold ml-2">
                      {balance !== null ? balance.toFixed(4) : 'Загрузка...'} SOL
                    </span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm">Создано NFT: <span id="statsCreated" className="text-purple-300 font-bold">{userCreated}</span></p>
                  <p className="text-sm">Продано NFT: <span id="statsSold" className="text-green-300 font-bold">{userSold}</span></p>
                </div>
              </div>
            </div>
          )}
        </header>

        <div className="flex gap-4 mb-8 border-b border-white/20 overflow-x-auto">
          <button onClick={() => setActiveTab(1)} id="tab1" className={
            activeTab === 1 
            ? "px-6 py-3 font-semibold text-purple-400 border-b-2 border-purple-400 whitespace-nowrap transition"
            : "px-6 py-3 font-semibold text-gray-400 hover:text-white whitespace-nowrap transition"
          }>
            Генерация
          </button>
          <button onClick={() => setActiveTab(2)} id="tab2" className={
            activeTab === 2
            ? "px-6 py-3 font-semibold text-purple-400 border-b-2 border-purple-400 whitespace-nowrap transition"
            : "px-6 py-3 font-semibold text-gray-400 hover:text-white whitespace-nowrap transition"
          }>
            Коллекция <span id="countCollection" className="bg-purple-600 px-2 py-0.5 rounded-full text-xs ml-1">{nfts.length}</span>
          </button>
          <button onClick={() => setActiveTab(3)} id="tab3" className={
            activeTab === 3
            ? "px-6 py-3 font-semibold text-purple-400 border-b-2 border-purple-400 whitespace-nowrap transition"
            : "px-6 py-3 font-semibold text-gray-400 hover:text-white whitespace-nowrap transition"
          }>
            Маркетплейс <span id="countMarket" className="bg-green-600 px-2 py-0.5 rounded-full text-xs ml-1">{marketNfts.length}</span>
          </button>
        </div>

        {/* --- КОНТЕНТ ВКЛАДКИ 1 (Генерация) --- */}
        <div id="content1" style={{display: activeTab === 1 ? 'block' : 'none'}}>
          <div className="grid lg:grid-cols-2 gap-8">
            {/* ... (Генератор и Предпросмотр) ... */}

            <div className="space-y-6">
              <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-6 border border-white/20 shadow-xl">
                <h2 className="text-2xl font-bold mb-4">AI Генератор</h2>
                <div className="space-y-4">
                  
                  {/* --- ПОЛЯ ГЕНЕРАТОРА --- */}
                  <div>
                    <label className="block text-sm font-medium mb-2">Описание (русский или английский)</label>
                    <textarea 
                      id="promptInput" 
                      placeholder="Например: космический корабль в стиле киберпанк..." 
                      className="w-full bg-black/30 border border-purple-500/50 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:border-purple-500 transition resize-none" 
                      rows="4"
                      value={prompt} 
                      onChange={(e) => setPrompt(e.target.value)} 
                      disabled={isGenerating || isMinting}
                    ></textarea>
                    <p className="text-xs text-gray-400 mt-1">Работает с русским и английским</p>
                  </div>
  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">Стиль</label>
                      <select 
                        id="styleSelect" 
                        className="w-full bg-black/30 border border-purple-500/50 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-purple-500"
                        value={style} 
                        onChange={(e) => setStyle(e.target.value)} 
                        disabled={isGenerating || isMinting} 
                      >
                        <option value="realistic">Реалистичный</option>
                        <option value="anime">Аниме</option>
                        <option value="cyberpunk">Киберпанк</option>
                        <option value="fantasy">Фэнтези</option>
                        <option value="abstract">Абстракция</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">Размер</label>
                      <select 
                        id="sizeSelect" 
                        className="w-full bg-black/30 border border-purple-500/50 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-purple-500"
                        value={size} 
                        onChange={(e) => setSize(e.target.value)} 
                        disabled={isGenerating || isMinting}
                      >
                        <option value="512">512x512</option>
                        <option value="768">768x768</option>
                        <option value="1024">1024x1024</option>
                      </select>
                    </div>
                  </div>

                  <button 
                    onClick={generateArt} 
                    id="genBtn" 
                    className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 py-4 rounded-xl font-bold text-lg shadow-lg transition disabled:opacity-50"
                    disabled={isGenerating || isMinting} 
                  >
                    {isGenerating ? 'Генерация...' : 'Сгенерировать изображение'}
                  </button>

                </div>
              </div>

              {/* --- БЛОК МИНТИНГА --- */}
              <div id="mintBox" style={{display: generatedImageUrl ? 'block' : 'none'}} className="bg-white/10 backdrop-blur-xl rounded-2xl p-6 border border-white/20 shadow-xl">
                <h2 className="text-2xl font-bold mb-4">Создать NFT</h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Название</label>
                    <input type="text" id="nftName" className="w-full bg-black/30 border border-purple-500/50 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-purple-500"
                      value={nftName}
                      onChange={(e) => setNftName(e.target.value)}
                      disabled={isMinting}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Описание</label>
                    <textarea id="nftDesc" rows="2" className="w-full bg-black/30 border border-purple-500/50 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-purple-500 resize-none"
                      value={nftDesc}
                      onChange={(e) => setNftDesc(e.target.value)}
                      disabled={isMinting}
                    ></textarea>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-2">Цена (SOL)</label>
                      <input type="number" id="nftPrice" step="0.1" min="0.1" className="w-full bg-black/30 border border-purple-500/50 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-purple-500"
                        value={nftPrice}
                        onChange={(e) => setNftPrice(parseFloat(e.target.value))}
                        disabled={isMinting}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-2">Роялти (%)</label>
                      <input type="number" id="nftRoyalty" step="1" min="0" max="50" className="w-full bg-black/30 border border-purple-500/50 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-purple-500"
                        value={nftRoyalty}
                        onChange={(e) => setNftRoyalty(parseInt(e.target.value))}
                        disabled={isMinting}
                      />
                    </div>
                  </div>
                  <button 
                    onClick={mintNFT} 
                    className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 py-4 rounded-xl font-bold shadow-lg transition disabled:opacity-50"
                    disabled={isMinting}
                  >
                    {isMinting ? 'Создание NFT...' : 'Создать NFT на Solana'}
                  </button>
                </div>
              </div>

            </div>

            {/* --- ПРЕДПРОСМОТР --- */}
            <div>
              <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-6 border border-white/20 shadow-xl sticky top-6">
                <h2 className="text-2xl font-bold mb-4">Предпросмотр</h2>
                
                <div id="previewBox" className="aspect-square rounded-xl bg-black/40 border-2 border-dashed border-purple-500/50 flex items-center justify-center mb-4">
                  {isGenerating ? (
                    <div className="text-center p-6">
                      <div className="text-7xl mb-4 animate-pulse">🎨</div>
                      <p className="text-white text-lg">AI создаёт изображение...</p>
                    </div>
                  ) : generatedImageUrl ? (
                    <img src={generatedImageUrl} className="w-full h-full object-cover rounded-xl shadow-2xl" alt="Сгенерированное NFT" />
                  ) : (
                    <div className="text-center p-6">
                      <div className="text-7xl mb-4">🎨</div>
                      <p className="text-gray-300 text-lg">Изображение появится здесь</p>
                      <p className="text-gray-500 text-sm mt-2">Введите промпт и нажмите генерацию</p>
                    </div>
                  )}
                </div>

                {generationStats && ( 
                  <div id="imageStats" className="bg-black/40 rounded-xl p-4 space-y-2 text-sm">
                    <p>Размер: <span id="imgSize" className="text-purple-300">{generationStats.size}</span></p>
                    <p>Время: <span id="imgTime" className="text-purple-300">{generationStats.time}</span></p>
                    <p>Язык: <span id="imgLang" className="text-purple-300">{generationStats.lang}</span></p>
                    <p>Стиль: <span id="imgStyle" className="text-purple-300">{generationStats.style}</span></p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* --- КОНТЕНТ ВКЛАДКИ 2 (Коллекция) --- */}
        <div id="content2" style={{display: activeTab === 2 ? 'block' : 'none'}}>
            <div className="mb-6">
                <h2 className="text-3xl font-bold mb-2">Моя коллекция NFT</h2>
                <p className="text-gray-400">Управляйте своими NFT</p>
            </div>
            
            {nfts.length === 0 ? (
                <div id="emptyCollection" className="text-center py-20">
                    <div className="text-8xl mb-6">📚</div>
                    <h3 className="text-3xl font-bold mb-4">Коллекция пуста</h3>
                    <p className="text-gray-400 mb-8 text-lg">Создайте свой первый NFT</p>
                    <button onClick={() => setActiveTab(1)} className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 px-8 py-4 rounded-xl font-bold text-lg shadow-lg transition">
                        Создать NFT
                    </button>
                </div>
            ) : (
                <div id="collectionGrid" className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {nfts.map((nft, index) => renderNFTCard(nft, false, index))}
                </div>
            )}
        </div>

        {/* --- КОНТЕНТ ВКЛАДКИ 3 (Маркетплейс) --- */}
        <div id="content3" style={{display: activeTab === 3 ? 'block' : 'none'}}>
            <div className="mb-6 flex items-center justify-between flex-wrap gap-4">
                <div>
                    <h2 className="text-3xl font-bold mb-2">Маркетплейс</h2>
                    <p className="text-gray-400">Покупайте и продавайте NFT</p>
                </div>
                <div className="bg-white/10 backdrop-blur-xl rounded-xl p-4 border border-white/20">
                    <p className="text-sm text-gray-400">Статистика</p>
                    <p className="text-2xl font-bold text-green-400"><span id="totalSold">{sold.length}</span> продано</p>
                    <p className="text-sm text-purple-300">Объём: <span id="totalVol">{volume.toFixed(2)}</span> SOL</p>
                </div>
            </div>
            
            {marketNfts.length === 0 ? (
                <div id="emptyMarket" className="text-center py-20">
                    <div className="text-8xl mb-6">🛒</div>
                    <h3 className="text-3xl font-bold mb-4">Маркетплейс пуст</h3>
                    <p className="text-gray-400 mb-8 text-lg">NFT для продажи пока нет</p>
                </div>
            ) : (
                <div id="marketGrid" className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {marketNfts.map((nft, index) => renderNFTCard(nft, true, index))}
                </div>
            )}
        </div>

      </div>

      {/* РЕНДЕРИМ МОДАЛЬНОЕ ОКНО ВНЕ ОСНОВНОГО КОНТЕНТА */}
      <TransactionModal />
    </div>
  );
};