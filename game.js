const { GoogleGenerativeAI } = require("@google/generative-ai");

// --- CONFIGURATION ---
const MODEL_NAME = "gemini-3-flash-preview"; // LOCKED

class GameEngine {
    constructor() {
        // 1. Load API Key from LocalStorage if available
        const savedKey = localStorage.getItem("user_api_key");
        if(savedKey) document.getElementById('api-key-input').value = savedKey;

        this.genAI = null;
        this.model = null;
        
        this.state = {
            persona: null,
            monthIndex: 0,
            accounts: { cash: 0, hysa: 0, fixed: 0 },
            portfolio: { tbill: 0, sti: 0, sp500: 0, gold: 0, btc: 0 },
            debt: 0,
            income: 0,
            stats: { happy: 80, health: 80, rel: 50 },
            todos: { education: false, network: false, event: false, daily: false },
            monthlySpending: { education: 0, network: 0, event: 0, daily: 0 },
            history: []
        };

        this.months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        
        // Setup Cat Clicker
        const catImg = document.querySelector('.cat-avatar');
        catImg.onclick = (e) => { e.stopPropagation(); chatbot.open(); };
        catImg.style.cursor = "pointer";
        catImg.style.pointerEvents = "auto"; 
    }

    // --- 1. SETUP PHASE ---
    
    // Helper to Init AI
    initAI() {
        const key = document.getElementById('api-key-input').value.trim();
        if(!key.startsWith("AIza")) {
            alert("Please paste a valid API Key first!");
            return false;
        }
        localStorage.setItem("user_api_key", key);
        try {
            this.genAI = new GoogleGenerativeAI(key);
            this.model = this.genAI.getGenerativeModel({ model: MODEL_NAME });
            return true;
        } catch(e) { 
            alert("API Error: " + e.message); 
            return false; 
        }
    }

    async generatePersonas() {
        if(!this.initAI()) return;

        const grid = document.getElementById('persona-grid');
        grid.innerHTML = "<p style='width:100%; text-align:center;'>Consulting the stars... (Generating)</p>";
        document.getElementById('btn-start').disabled = true;

        try {
            const prompt = `
            Generate 4 Singaporean youth RPG characters.
            Return a JSON ARRAY of objects with keys: "name", "job", "income" (number), "debt" (number), "goal".
            Example: [{"name":"Ali","job":"Student","income":500,"debt":0,"goal":"PC"}]
            Strict JSON only.
            `;
            
            const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 8000));
            const apiCall = this.model.generateContent(prompt);
            const result = await Promise.race([apiCall, timeout]);

            const text = result.response.text().replace(/```json/g, "").replace(/```/g, "").trim();
            const personas = JSON.parse(text);

            if (!personas || personas.length === 0) throw new Error("Invalid Data");
            this.renderPersonas(personas);

        } catch(e) { 
            console.error(e);
            grid.innerHTML = `
                <div style="text-align:center; width:100%">
                    <p style="color:#ff6b6b">Connection Error: ${e.message}</p>
                    <button class="btn" onclick="game.generatePersonas()">Retry</button>
                </div>
            `;
        }
    }

    renderPersonas(list) {
        const grid = document.getElementById('persona-grid');
        grid.innerHTML = "";
        list.forEach(p => {
            const div = document.createElement('div');
            div.className = "persona-card";
            div.innerHTML = `
                <h3>${p.name}</h3>
                <p><b>${p.job}</b></p>
                <p>Inc: $${p.income}</p>
                <p>Debt: $${p.debt}</p>
                <p style="font-size:12px; color:#666; margin-top:5px">Goal: ${p.goal}</p>
            `;
            div.onclick = () => {
                this.state.persona = p;
                document.querySelectorAll('.persona-card').forEach(c => c.classList.remove('selected'));
                div.classList.add('selected');
                document.getElementById('btn-start').disabled = false;
            };
            grid.appendChild(div);
        });
    }

    mockPersonas() {
        const fakes = [
            { name: "Mochi", job: "Slime Rancher", income: 2000, debt: 0, goal: "Buy Farm" },
            { name: "Pip", job: "Junior Baker", income: 1800, debt: 5000, goal: "Open Cafe" },
            { name: "Kai", job: "NSF Officer", income: 1100, debt: 0, goal: "Uni Fees" },
            { name: "Sarah", job: "Graphic Design", income: 3000, debt: 15000, goal: "Freedom" }
        ];
        this.renderPersonas(fakes);
    }

    startPlanner() {
        this.state.monthIndex = 0; 
        
        // Init Accounts
        this.state.accounts.cash = this.state.persona.income;
        this.state.accounts.hysa = 500;
        this.state.debt = this.state.persona.debt;
        this.state.income = this.state.persona.income;
        
        // Update UI
        document.getElementById('p-name').innerText = this.state.persona.name;
        document.getElementById('p-job').innerText = this.state.persona.job;
        document.getElementById('p-goal').innerText = this.state.persona.goal;

        // Build Month Grid
        const mGrid = document.getElementById('month-grid');
        mGrid.innerHTML = "";
        this.months.forEach((m, i) => {
            const div = document.createElement('div');
            div.className = `month-card ${i === 0 ? '' : 'locked'}`;
            div.innerText = m;
            div.id = `month-${i}`;
            div.onclick = () => this.enterMonth(i);
            mGrid.appendChild(div);
        });

        nav.show('screen-planner');
        cat.say("Click January to start!");
    }

    // --- 2. MONTH LOGIC ---
    enterMonth(idx) {
        if (idx !== this.state.monthIndex) return;

        if (idx > 0) {
            this.state.accounts.cash += this.state.income;
            this.state.accounts.cash += Math.floor(this.state.accounts.cash * (0.005/12));
            this.state.accounts.hysa += Math.floor(this.state.accounts.hysa * (0.01/12));
            this.state.accounts.fixed += Math.floor(this.state.accounts.fixed * (0.02/12));
            this.state.debt += Math.floor(this.state.debt * (0.04/12));
        }

        // Reset
        this.state.monthlySpending = { education: 0, network: 0, event: 0, daily: 0 };
        this.state.todos = { education: false, network: false, event: false, daily: false };
        this.updateCheckboxes();

        document.getElementById('act-month-name').innerText = this.months[idx];
        this.updateStatsUI();
        nav.show('screen-activities');
        
        if (idx === 0) cat.say("Click the pink 'Net Worth' note to manage your money! 💰");
    }

    // --- 3. SCENARIOS ---
    async openScenario(type) {
        if (this.state.todos[type]) return;

        // Special: Scenario needs AI
        // If user didn't enter key, we use MOCK data for scenarios too to prevent crash
        if (!this.model) {
            alert("No API Key connected. Using Mock Scenario.");
            this.resolveScenario(type, { txt: "Mock Choice", cost: 50 });
            return;
        }

        const modal = document.getElementById('modal-scenario');
        modal.classList.remove('hidden');
        document.getElementById('scen-title').innerText = type.toUpperCase();
        document.getElementById('scen-desc').innerText = "Loading scenario...";
        document.getElementById('scen-choices').innerHTML = "";

        try {
            const prompt = `
            Generate a "${type}" scenario for a ${this.state.persona.job}.
            If "education", relate to upskilling.
            Stats: Happy ${this.state.stats.happy}%, Health ${this.state.stats.health}%.
            JSON: { "desc": "...", "choices": [{"txt":"...", "cost":0, "happy": 5, "health": -5, "rel": 0}] }
            `;
            const result = await this.model.generateContent(prompt);
            const data = JSON.parse(result.response.text().replace(/```json/g, "").replace(/```/g, "").trim());

            document.getElementById('scen-desc').innerText = data.desc;
            
            data.choices.forEach(c => {
                const btn = document.createElement('button');
                btn.className = "choice-btn";
                btn.innerText = c.txt + (c.cost ? ` ($${c.cost})` : "");
                btn.onclick = () => {
                    this.resolveScenario(type, c);
                    modal.classList.add('hidden');
                };
                document.getElementById('scen-choices').appendChild(btn);
            });

        } catch(e) { console.error(e); modal.classList.add('hidden'); }
    }

    resolveScenario(type, c) {
        const cost = c.cost || 0;
        this.state.accounts.cash -= cost;
        if (cost > 0) this.state.monthlySpending[type] += cost;

        this.state.stats.happy += (c.happy || 0);
        this.state.stats.health += (c.health || 0);
        this.state.stats.rel += (c.rel || 0);
        
        ['happy','health','rel'].forEach(k => {
            this.state.stats[k] = Math.max(0, Math.min(100, this.state.stats[k]));
        });

        this.state.history.push(`${type}: ${c.txt}`);
        this.state.todos[type] = true;
        this.updateCheckboxes();
        this.updateStatsUI();
        cat.say(`Done! ${type.toUpperCase()} complete.`);
    }

    updateCheckboxes() {
        ['education', 'network', 'event', 'daily'].forEach(k => {
            const el = document.getElementById('cb-'+k);
            const parent = el.parentElement;
            if (this.state.todos[k]) {
                el.innerText = "✅";
                parent.classList.add('done');
            } else {
                el.innerText = "";
                parent.classList.remove('done');
            }
        });
    }

    // --- 4. END OF MONTH ---
    async endMonth() {
        const allDone = Object.values(this.state.todos).every(val => val === true);
        if (!allDone) {
            cat.say("Finish your To-Do list first! 📝");
            return;
        }

        nav.show('screen-summary');
        
        const s = this.state;
        const totalCash = s.accounts.cash + s.accounts.hysa + s.accounts.fixed;
        const totalInv = Object.values(s.portfolio).reduce((a,b)=>a+b, 0);
        
        document.getElementById('sum-net').innerText = totalCash + totalInv - s.debt;
        document.getElementById('sum-save').innerText = s.accounts.hysa + s.accounts.fixed;

        // PIE CHART
        const spend = s.monthlySpending;
        const totalSpend = spend.education + spend.network + spend.event + spend.daily;
        const chart = document.getElementById('pie-chart');
        const legend = document.getElementById('pie-legend');
        legend.innerHTML = "";

        if (totalSpend === 0) {
            chart.style.background = '#ddd';
            legend.innerHTML = "No spending.";
        } else {
            const colors = { education:'#4ec9b0', network:'#ffd93d', event:'#ff6b6b', daily:'#6c5ce7' };
            const labels = { education:'Education', network:'Network', event:'Events', daily:'Daily' };
            let start = 0;
            let parts = [];
            
            for (const [k, v] of Object.entries(spend)) {
                if (v > 0) {
                    const p = (v / totalSpend) * 100;
                    parts.push(`${colors[k]} ${start}% ${start + p}%`);
                    start += p;
                    legend.innerHTML += `<div class="legend-item"><div class="color-dot" style="background:${colors[k]}"></div>${labels[k]}: $${v}</div>`;
                }
            }
            chart.style.background = `conic-gradient(${parts.join(', ')})`;
        }

        // ADVICE
        document.getElementById('sum-advice').innerText = "Analyzing...";
        if(this.model) {
            try {
                const prompt = `Act as Fortune Cat. Month spend: $${totalSpend}. Happy:${s.stats.happy}%. Advice?`;
                const res = await this.model.generateContent(prompt);
                document.getElementById('sum-advice').innerText = res.response.text().replace(/\*\*/g, "");
            } catch(e) { document.getElementById('sum-advice').innerText = "Meow. (Offline)"; }
        } else {
            document.getElementById('sum-advice').innerText = "Good job! (Mock Mode)";
        }
    }

    nextMonth() {
        document.getElementById(`month-${this.state.monthIndex}`).classList.add('completed');
        this.state.monthIndex++;
        if (this.state.monthIndex >= 12) {
            alert("Congratulations! Year Complete!");
            location.reload();
        } else {
            document.getElementById(`month-${this.state.monthIndex}`).classList.remove('locked');
            nav.show('screen-planner');
        }
    }

    updateStatsUI() {
        const s = this.state;
        const totalCash = s.accounts.cash + s.accounts.hysa + s.accounts.fixed;
        const totalInv = Object.values(s.portfolio).reduce((a,b)=>a+b, 0);

        document.getElementById('stat-net').innerText = totalCash + totalInv - s.debt;
        
        if(document.getElementById('stat-happy')) {
            document.getElementById('stat-happy').innerText = s.stats.happy;
            document.getElementById('bar-happy').style.width = s.stats.happy + "%";
            document.getElementById('stat-health').innerText = s.stats.health;
            document.getElementById('bar-health').style.width = s.stats.health + "%";
            document.getElementById('stat-rel').innerText = s.stats.rel;
            document.getElementById('bar-rel').style.width = s.stats.rel + "%";
        }
    }
}

// --- SUB-SYSTEMS ---
const nav = {
    show: (id) => {
        document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
        document.getElementById(id).classList.remove('hidden');
    }
};

const cat = {
    hideTimer: null,
    say: (msg) => {
        const bubble = document.getElementById('cat-bubble');
        bubble.innerText = msg;
        bubble.style.opacity = "1";
        bubble.style.pointerEvents = "auto";
        
        if (cat.hideTimer) clearTimeout(cat.hideTimer);
        cat.hideTimer = setTimeout(() => {
            bubble.style.opacity = "0";
            bubble.style.pointerEvents = "none";
        }, 5000);
    }
};

const bank = {
    tutorialShown: false,
    openUI: () => { 
        document.getElementById('modal-bank').classList.remove('hidden'); 
        bank.updateUI(); 
        if(!bank.tutorialShown) {
            cat.say("Drag sliders to move Cash into Savings! 💸");
            bank.tutorialShown = true;
        }
    },
    closeUI: () => document.getElementById('modal-bank').classList.add('hidden'),
    
    updateUI: () => {
        const a = game.state.accounts;
        ['cash', 'hysa', 'fixed'].forEach(k => {
            document.getElementById(`bal-${k}`).innerText = a[k];
            document.getElementById(`sl-${k}`).max = a[k] + 2000; 
        });
        document.getElementById('bal-debt').innerText = game.state.debt;
    },
    
    sync: (acct, type) => {
        const i = document.getElementById(`in-${acct}`);
        const s = document.getElementById(`sl-${acct}`);
        
        if (type === 'num') {
            // Safety: Don't update slider if input is empty/invalid
            if (i.value === '') return; 
            s.value = i.value;
        } else {
            i.value = s.value;
        }
    },
    
    transfer: (acct, dir) => {
        const val = parseInt(document.getElementById(`in-${acct}`).value);
        if(!val || val <= 0) return alert("Invalid amount");

        if (dir === 'in') { 
            if (acct === 'cash') return alert("Already in Cashflow.");
            if (game.state.accounts.cash >= val) {
                game.state.accounts.cash -= val;
                game.state.accounts[acct] += val;
            } else return alert("Not enough Cashflow.");
        } else { 
            if (game.state.accounts[acct] >= val) {
                game.state.accounts[acct] -= val;
                if(acct !== 'cash') game.state.accounts.cash += val;
            } else return alert("Insufficient funds.");
        }
        bank.updateUI();
        game.updateStatsUI();
    },

    repayDebt: () => {
        const val = parseInt(document.getElementById('in-debt').value);
        if(!val || val <= 0) return;
        if (game.state.accounts.cash >= val) {
            const pay = Math.min(val, game.state.debt);
            game.state.accounts.cash -= pay;
            game.state.debt -= pay;
            bank.updateUI();
            game.updateStatsUI();
        } else alert("Not enough Cashflow.");
    }
};

const invest = {
    tutorialShown: false,
    data: {
        tbill: { name: "T-Bill", symbol: "US10Y", price: 100, risk: "Low" },
        sti: { name: "STI ETF", symbol: "SGX:ES3", price: 3.2, risk: "Med" },
        sp500: { name: "S&P 500", symbol: "AMEX:SPY", price: 450, risk: "Med" },
        gold: { name: "Gold", symbol: "OANDA:XAUUSD", price: 2000, risk: "Low" },
        btc: { name: "Bitcoin", symbol: "COINBASE:BTCUSD", price: 40000, risk: "High" }
    },
    current: null,

    openUI: () => {
        document.getElementById('modal-bank').classList.add('hidden');
        document.getElementById('modal-invest').classList.remove('hidden');
        if (game.state.monthIndex === 0 && !invest.tutorialShown) {
            cat.say("Assets grow wealth! Buy low, sell high! 📉");
            invest.tutorialShown = true;
        }
        if (!invest.current) invest.load('tbill');
    },

    closeUI: () => {
        document.getElementById('modal-invest').classList.add('hidden');
        document.getElementById('modal-bank').classList.remove('hidden');
    },

    load: (key) => {
        invest.current = key;
        const d = invest.data[key];
        document.getElementById('inv-name').innerText = d.name;
        document.getElementById('inv-price').innerText = d.price;
        document.getElementById('inv-risk').innerText = d.risk;
        document.getElementById('inv-owned').innerText = game.state.portfolio[key];

        const c = document.getElementById('tv-chart-container');
        c.innerHTML = "";
        const s = document.createElement('script');
        s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-mini-symbol-overview.js';
        s.async = true;
        s.innerHTML = JSON.stringify({
            "symbol": d.symbol, "width": "100%", "height": "100%", "locale": "en",
            "dateRange": "12M", "colorTheme": "light", "autosize": true, "largeChartUrl": ""
        });
        c.appendChild(s);
    },

    trade: (action) => {
        const amt = parseInt(document.getElementById('inv-amount').value);
        if (!amt || amt <= 0) return alert("Invalid amount");
        const key = invest.current;
        
        if (action === 'buy') {
            if (game.state.accounts.cash >= amt) {
                game.state.accounts.cash -= amt;
                game.state.portfolio[key] += amt;
            } else return alert("Not enough Cashflow.");
        } else {
            if (game.state.portfolio[key] >= amt) {
                game.state.portfolio[key] -= amt;
                game.state.accounts.cash += amt;
            } else return alert("Not enough assets.");
        }
        document.getElementById('inv-owned').innerText = game.state.portfolio[key];
        game.updateStatsUI();
    }
};

const chatbot = {
    open: (msg) => {
        document.getElementById('modal-chat').classList.remove('hidden');
        if(msg) chatbot.addMsg(msg, 'bot');
    },
    send: async () => {
        const input = document.getElementById('chat-user-input');
        const txt = input.value;
        if(!txt) return;
        chatbot.addMsg(txt, 'user');
        input.value = "";
        
        try {
            const prompt = `Act as Fortune Cat Advisor. User: "${txt}". Keep it cute.`;
            const res = await game.model.generateContent(prompt);
            chatbot.addMsg(res.response.text(), 'bot');
        } catch(e) { chatbot.addMsg("Zzz... (Offline)", 'bot'); }
    },
    addMsg: (txt, type) => {
        const box = document.getElementById('chat-history');
        const p = document.createElement('p');
        p.className = type === 'bot' ? 'bot-msg' : 'user-msg';
        p.innerText = txt;
        box.appendChild(p);
        const clear = document.createElement('div');
        clear.style.clear = 'both';
        box.appendChild(clear);
        box.scrollTop = box.scrollHeight;
    }
};

const game = new GameEngine();