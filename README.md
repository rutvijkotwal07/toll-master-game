# 🚧 Toll Master – The Smart Toll Puzzle

A colourful, cartoon-style browser puzzle game built with **HTML5, CSS3, and Vanilla JavaScript** where you act as the toll plaza controller and clear incoming vehicles in the minimum possible number of rounds using **Queue (FIFO)**, **Stack (Undo)**, **Arrays/Lists**, and a **Greedy Optimal Solver**.

---

## 🎮 Game Concept

Vehicles arrive in a queue at a 2-unit capacity toll gate:

- **Small Vehicle (1 unit):** Needs **1 pass**. After passing the gate, it exits permanently.
- **Long Vehicle (2 units):** Needs **2 passes**.
  - **Pass 1:** Moves the vehicle into the **Waiting Area**.
  - **Pass 2:** Moves the vehicle from the Waiting Area through the gate to exit permanently.
- **Valid Rounds (Max Gate Capacity = 2 units):**
  - 1 Small vehicle (1 unit)
  - 2 Small vehicles (2 units)
  - 1 Long vehicle — Pass 1 or Pass 2 (2 units)
- **Invalid Rounds (Rejected):**
  - 1 Small + 1 Long (3 units)
  - 2 Long vehicles (4 units)

---

## 🏆 Difficulty Levels

1. **Level 1 – Basic:** Select any vehicle in the queue or waiting area. Learn gate capacity and two-pass long vehicles.
2. **Level 2 – Strategy:** Same flexible selection (`S#1, L#2, S#3, L#4, S#5, S#6`), scored against the Greedy optimal minimum of **6 rounds**.
3. **Level 3 – Advanced (Strict FIFO):**
   - Only the **FRONT** vehicle in the queue (or a waiting long vehicle) can be selected.
   - Two Small vehicles can pass together **only if they are adjacent at the front**.
   - Limited **Waiting Area capacity (2 slots)** enforced.

---

## 🧠 Data Structures & Algorithms Implemented

| Concept | Implementation in `script.js` | Purpose |
| :--- | :--- | :--- |
| **Queue (FIFO)** | `Queue` class (`enqueue`, `dequeue`, `peek`, `isEmpty`) | Manages arriving vehicles from `REAR` to `FRONT` |
| **Stack (LIFO)** | `Stack` class (`push`, `pop`, `isEmpty`) | Stores full round-by-round snapshots for **UNDO** |
| **Array / List** | Vehicle objects (`id`, `type`, `remainingPasses`, `status`, `position`) | Tracks waiting area, queue, and completed vehicles |
| **Greedy Algorithm** | `calculateOptimalRounds()` | Computes `ceil(S/2) + 2L` in free selection and simulates strict FIFO + waiting limits in Level 3 |

---

## 🛠️ Tech Stack

- **HTML5** – Multi-screen layout (Home, Gameplay, Win, How to Play modal)
- **CSS3** – Cartoon plaza scenery, animated sun/clouds, rotating toll barrier, responsive layout
- **Vanilla JavaScript (ES6+)** – DSA classes, validation engine, vehicle pass animations, Web Audio API sound effects

---

## 🚀 How to Run Locally (VS Code)

1. **Clone or open the folder** in VS Code:
   ```bash
   git clone https://github.com/<your-username>/toll-master-game.git
   cd toll-master-game
   ```
2. **Option A – VS Code Live Server (Recommended):**
   - Install the **Live Server** extension in VS Code.
   - Right-click `index.html` and click **Open with Live Server**.
3. **Option B – Python or Node static server:**
   ```bash
   python -m http.server 8080
   # or
   npx serve .
   ```
   Open `http://localhost:8080` in your browser.
4. **Option C – Direct File:**
   - Double-click `index.html` to run directly in any modern browser (no backend required).