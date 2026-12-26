/**
 * Logic Reasoning Simulator - Modul Mesin Logika (logic-engine.js)
 * -----------------------------------------------------------------
 * Memproses ekspresi logika proposisional dengan fokus pada:
 *   - Negasi      (¬, ~, !, NOT)   [prioritas tertinggi: 3, unary kanan]
 *   - Implikasi   (→, ->, =>)      [prioritas menengah: 2, biner]
 *   - Bi-Implikasi (↔, <->, <=>)   [prioritas terendah: 1, biner]
 *   - Kurung      ( )              [mengubah urutan evaluasi]
 *
 * Modul ini berdiri sendiri (tanpa ketergantungan DOM) agar mudah diuji
 * dan dijelaskan dalam dokumentasi/laporan akademik.
 */

(function (global) {
  'use strict';

  const MAX_VARIABLES = 5;

  /**
   * Memecah teks ekspresi menjadi daftar token terstruktur.
   * Mendukung penulisan simbol Unicode maupun ASCII (mis. ->, <->, ~).
   */
  function tokenize(input) {
    const tokens = [];
    let i = 0;

    while (i < input.length) {
      const ch = input[i];

      // Lewati spasi
      if (/\s/.test(ch)) {
        i++;
        continue;
      }

      // Kurung buka & tutup
      if (ch === '(') {
        tokens.push({ type: 'LPAREN', value: '(', pos: i });
        i++;
        continue;
      }
      if (ch === ')') {
        tokens.push({ type: 'RPAREN', value: ')', pos: i });
        i++;
        continue;
      }

      // Operator Bi-Implikasi: ↔, <->, <=>
      if (ch === '↔' || ch === '⇔') {
        tokens.push({ type: 'IFF', value: '↔', pos: i });
        i++;
        continue;
      }
      if (input.slice(i, i + 3) === '<->' || input.slice(i, i + 3) === '<=>') {
        tokens.push({ type: 'IFF', value: '↔', pos: i });
        i += 3;
        continue;
      }

      // Operator Implikasi: →, ->, =>
      if (ch === '→' || ch === '⇒') {
        tokens.push({ type: 'IMP', value: '→', pos: i });
        i++;
        continue;
      }
      if (input.slice(i, i + 2) === '->' || input.slice(i, i + 2) === '=>') {
        tokens.push({ type: 'IMP', value: '→', pos: i });
        i += 2;
        continue;
      }

      // Operator Negasi: ¬, ~, !, atau kata NOT
      if (ch === '¬' || ch === '~' || ch === '!') {
        tokens.push({ type: 'NOT', value: '¬', pos: i });
        i++;
        continue;
      }
      if (/^NOT\b/i.test(input.slice(i))) {
        tokens.push({ type: 'NOT', value: '¬', pos: i });
        i += 3;
        continue;
      }

      // Operan / Variabel (1 huruf alfabet)
      if (/[a-zA-Z]/.test(ch)) {
        // Deteksi bila pengguna menulis kata panjang selain NOT
        let j = i + 1;
        while (j < input.length && /[a-zA-Z]/.test(input[j])) j++;
        if (j - i > 1) {
          const word = input.slice(i, j);
          throw new Error(
            `Kata "${word}" tidak dikenali. Gunakan satu huruf untuk setiap operan (contoh: P, Q, R) atau kata NOT untuk negasi.`
          );
        }
        tokens.push({ type: 'VAR', value: ch.toUpperCase(), pos: i });
        i++;
        continue;
      }

      // Karakter tidak valid
      if (ch === '&' || ch === '∧' || ch === '|' || ch === '∨' || ch === '^') {
        throw new Error(
          `Operator "${ch}" berada di luar batasan aplikasi. Gunakan hanya operator Implikasi (→), Bi-Implikasi (↔), dan Negasi (¬).`
        );
      }

      throw new Error(`Karakter "${ch}" pada posisi ${i + 1} tidak dikenali.`);
    }

    return tokens;
  }

  /**
   * Membangun pohon sintaks abstrak (AST) dengan Recursive Descent Parser.
   * associativity: 'right' (standar logika) atau 'left' (kiri ke kanan)
   *
   * Urutan prioritas (rendah -> tinggi):
   *   1. Bi-Implikasi (↔)
   *   2. Implikasi    (→)
   *   3. Negasi       (¬)
   *   4. Primer       (Variabel atau ekspresi dalam kurung)
   */
  function parseExpression(input, associativity) {
    const assoc = associativity === 'left' ? 'left' : 'right';
    const trimmed = (input || '').trim();

    if (!trimmed) {
      throw new Error('Ekspresi masih kosong. Masukkan ekspresi seperti P → Q → R.');
    }

    const tokens = tokenize(trimmed);
    if (tokens.length === 0) {
      throw new Error('Ekspresi masih kosong. Masukkan ekspresi seperti P → Q → R.');
    }

    let cursor = 0;
    const varSet = new Set();

    function peek() {
      return tokens[cursor] || null;
    }

    function consume() {
      return tokens[cursor++];
    }

    // Level 1: Bi-Implikasi (↔)
    function parseIff() {
      if (assoc === 'right') {
        const left = parseImp();
        if (peek() && peek().type === 'IFF') {
          consume();
          const right = parseIff();
          return { type: 'IFF', op: '↔', left, right, explicitGrouped: false };
        }
        return left;
      } else {
        let node = parseImp();
        while (peek() && peek().type === 'IFF') {
          consume();
          const right = parseImp();
          node = { type: 'IFF', op: '↔', left: node, right, explicitGrouped: false };
        }
        return node;
      }
    }

    // Level 2: Implikasi (→)
    function parseImp() {
      if (assoc === 'right') {
        const left = parseNot();
        if (peek() && peek().type === 'IMP') {
          consume();
          const right = parseImp();
          return { type: 'IMP', op: '→', left, right, explicitGrouped: false };
        }
        return left;
      } else {
        let node = parseNot();
        while (peek() && peek().type === 'IMP') {
          consume();
          const right = parseNot();
          node = { type: 'IMP', op: '→', left: node, right, explicitGrouped: false };
        }
        return node;
      }
    }

    // Level 3: Negasi (¬) - selalu right-associative unary
    function parseNot() {
      if (peek() && peek().type === 'NOT') {
        consume();
        const operand = parseNot();
        return { type: 'NOT', op: '¬', operand };
      }
      return parsePrimary();
    }

    // Level 4: Operan atau tanda kurung
    function parsePrimary() {
      const tok = peek();
      if (!tok) {
        throw new Error('Ekspresi tidak lengkap. Ada operan yang hilang di akhir ekspresi.');
      }

      if (tok.type === 'VAR') {
        consume();
        varSet.add(tok.value);
        return { type: 'VAR', name: tok.value };
      }

      if (tok.type === 'LPAREN') {
        consume();
        if (peek() && peek().type === 'RPAREN') {
          throw new Error('Tanda kurung kosong "()" tidak valid.');
        }
        const inner = parseIff();
        const closing = peek();
        if (!closing || closing.type !== 'RPAREN') {
          throw new Error('Tanda kurung tidak seimbang: kurang kurung tutup ")".');
        }
        consume();
        inner.explicitGrouped = true;
        return inner;
      }

      if (tok.type === 'RPAREN') {
        throw new Error(`Ditemukan kurung tutup ")" berlebih pada posisi ${tok.pos + 1}.`);
      }

      throw new Error(
        `Operator "${tok.value}" pada posisi ${tok.pos + 1} tidak pada tempatnya. Pastikan setiap operator biner diapit dua operan.`
      );
    }

    const ast = parseIff();

    // Pastikan seluruh token telah dikonsumsi
    if (cursor < tokens.length) {
      const leftover = tokens[cursor];
      if (leftover.type === 'RPAREN') {
        throw new Error(`Tanda kurung tidak seimbang: kurung tutup ")" berlebih pada posisi ${leftover.pos + 1}.`);
      }
      if (leftover.type === 'VAR') {
        throw new Error(
          `Ditemukan dua operan berurutan sebelum "${leftover.value}" tanpa operator. Tambahkan "→" atau "↔" di antara keduanya.`
        );
      }
      if (leftover.type === 'NOT') {
        throw new Error(
          `Negasi "${leftover.value}" tidak bisa langsung diletakkan setelah operan. Tambahkan operator "→" atau "↔" sebelumnya.`
        );
      }
      throw new Error(`Ekspresi tidak valid di dekat "${leftover.value}".`);
    }

    const variables = Array.from(varSet).sort();
    if (variables.length > MAX_VARIABLES) {
      throw new Error(
        `Jumlah operan unik (${variables.length}) melebihi batas maksimum ${MAX_VARIABLES} operan agar tabel kebenaran tetap ringkas dan mudah dibaca.`
      );
    }

    // Hitung informasi struktur untuk edukasi
    const stats = analyzeAST(ast);

    return {
      input: trimmed,
      associativity: assoc,
      tokens,
      ast,
      variables,
      stats,
      normalized: formatAST(ast, false),
      fullyParenthesized: formatAST(ast, true),
    };
  }

  /**
   * Menganalisis fitur ekspresi untuk memberikan catatan edukatif.
   */
  function analyzeAST(node) {
    let impCount = 0;
    let iffCount = 0;
    let notCount = 0;
    let ungroupedImpChain = false;
    let ungroupedIffChain = false;
    let mixedPrecedenceNote = false;
    let maxSameIffChain = 0;

    function walk(n, iffDepth) {
      if (!n) return;
      if (n.type === 'VAR') return;
      if (n.type === 'NOT') {
        notCount++;
        walk(n.operand, 0);
        return;
      }
      if (n.type === 'IMP') {
        impCount++;
        if (
          (n.left.type === 'IMP' && !n.left.explicitGrouped) ||
          (n.right.type === 'IMP' && !n.right.explicitGrouped)
        ) {
          ungroupedImpChain = true;
        }
        walk(n.left, 0);
        walk(n.right, 0);
        return;
      }
      if (n.type === 'IFF') {
        iffCount++;
        const nextDepth = iffDepth + 1;
        if (nextDepth > maxSameIffChain) maxSameIffChain = nextDepth;
        if (
          (n.left.type === 'IFF' && !n.left.explicitGrouped) ||
          (n.right.type === 'IFF' && !n.right.explicitGrouped)
        ) {
          ungroupedIffChain = true;
        }
        if (
          (n.left.type === 'IMP' && !n.left.explicitGrouped) ||
          (n.right.type === 'IMP' && !n.right.explicitGrouped)
        ) {
          mixedPrecedenceNote = true;
        }
        walk(n.left, n.left.explicitGrouped ? 0 : nextDepth);
        walk(n.right, n.right.explicitGrouped ? 0 : nextDepth);
      }
    }

    walk(node, 0);

    return {
      impCount,
      iffCount,
      notCount,
      totalOperators: impCount + iffCount + notCount,
      hasMultipleOperands: impCount + iffCount >= 2,
      ungroupedImpChain,
      ungroupedIffChain,
      mixedPrecedenceNote,
      maxSameIffChain,
    };
  }

  /**
   * Mengubah AST kembali menjadi string ekspresi.
   * fullParens = true menampilkan seluruh kurung secara eksplisit.
   */
  function formatAST(node, fullParens) {
    if (!node) return '';
    if (node.type === 'VAR') return node.name;
    if (node.type === 'NOT') {
      const inner = formatAST(node.operand, fullParens);
      if (node.operand.type === 'VAR' || node.operand.type === 'NOT') {
        return `¬${inner}`;
      }
      return `¬(${inner})`;
    }
    const leftStr = formatAST(node.left, fullParens);
    const rightStr = formatAST(node.right, fullParens);
    if (fullParens) {
      return `(${leftStr} ${node.op} ${rightStr})`;
    }
    const l =
      node.left.type !== 'VAR' && node.left.type !== 'NOT' && node.left.explicitGrouped
        ? `(${leftStr})`
        : leftStr;
    const r =
      node.right.type !== 'VAR' && node.right.type !== 'NOT' && node.right.explicitGrouped
        ? `(${rightStr})`
        : rightStr;
    return `${l} ${node.op} ${r}`;
  }

  function labelBool(val) {
    return val ? 'BENAR (T)' : 'SALAH (F)';
  }

  /**
   * Mengevaluasi AST untuk satu kombinasi nilai variabel.
   * Mengembalikan hasil akhir, seluruh langkah evaluasi berurutan,
   * serta salinan pohon yang sudah dianotasi dengan nilai T/F.
   */
  function evaluateAST(ast, values) {
    const steps = [];
    const subValues = new Map();

    function evalNode(node, isRoot) {
      if (node.type === 'VAR') {
        const val = Boolean(values[node.name]);
        return {
          ...node,
          value: val,
          expr: node.name,
        };
      }

      if (node.type === 'NOT') {
        const child = evalNode(node.operand, false);
        const val = !child.value;
        const expr =
          node.operand.type === 'VAR' || node.operand.type === 'NOT'
            ? `¬${child.expr}`
            : `¬(${child.expr})`;
        const reason = `Negasi membalik nilai: karena ${child.expr} bernilai ${labelBool(child.value)}, maka ${expr} bernilai ${labelBool(val)}.`;
        steps.push({
          step: steps.length + 1,
          type: 'NOT',
          expr,
          shortExpr: formatSubExpr(node),
          operands: [{ expr: child.expr, value: child.value }],
          result: val,
          rule: 'Aturan Negasi (¬A)',
          reason,
          isFinal: isRoot,
        });
        subValues.set(formatSubExpr(node), val);
        return {
          ...node,
          operand: child,
          value: val,
          expr,
        };
      }

      const leftEval = evalNode(node.left, false);
      const rightEval = evalNode(node.right, false);
      const shortExpr = formatSubExpr(node);
      const expr = isRoot ? shortExpr : `(${shortExpr})`;

      let val = false;
      let rule = '';
      let reason = '';

      if (node.type === 'IMP') {
        val = !leftEval.value || rightEval.value;
        rule = 'Aturan Implikasi (A → B)';
        if (leftEval.value && !rightEval.value) {
          reason = `Implikasi bernilai SALAH karena anteseden (${leftEval.expr}) bernilai BENAR namun konsekuen (${rightEval.expr}) bernilai SALAH (janji dilanggar).`;
        } else if (leftEval.value && rightEval.value) {
          reason = `Implikasi bernilai BENAR karena anteseden (${leftEval.expr}) dan konsekuen (${rightEval.expr}) keduanya bernilai BENAR.`;
        } else {
          reason = `Implikasi bernilai BENAR (benar secara vakuos) karena anteseden (${leftEval.expr}) bernilai SALAH.`;
        }
      } else if (node.type === 'IFF') {
        val = leftEval.value === rightEval.value;
        rule = 'Aturan Bi-Implikasi (A ↔ B)';
        if (val) {
          reason = `Bi-Implikasi bernilai BENAR karena kedua sisi (${leftEval.expr} dan ${rightEval.expr}) memiliki nilai kebenaran yang SAMA (${labelBool(leftEval.value)}).`;
        } else {
          reason = `Bi-Implikasi bernilai SALAH karena nilai kebenaran kedua sisi BERBEDA: ${leftEval.expr} bernilai ${labelBool(leftEval.value)}, sedangkan ${rightEval.expr} bernilai ${labelBool(rightEval.value)}.`;
        }
      }

      steps.push({
        step: steps.length + 1,
        type: node.type,
        expr: shortExpr,
        operands: [
          { expr: leftEval.expr, value: leftEval.value },
          { expr: rightEval.expr, value: rightEval.value },
        ],
        result: val,
        rule,
        reason,
        isFinal: isRoot,
      });

      subValues.set(shortExpr, val);

      return {
        ...node,
        left: leftEval,
        right: rightEval,
        value: val,
        expr: shortExpr,
      };
    }

    const evaluatedTree = evalNode(ast, true);
    return {
      result: evaluatedTree.value,
      steps,
      evaluatedTree,
      subValues,
    };
  }

  /**
   * Membuat label sub-ekspresi yang bersih untuk kolom tabel & langkah evaluasi.
   */
  function formatSubExpr(node) {
    if (node.type === 'VAR') return node.name;
    if (node.type === 'NOT') {
      const inner = formatSubExpr(node.operand);
      return node.operand.type === 'VAR' || node.operand.type === 'NOT'
        ? `¬${inner}`
        : `¬(${inner})`;
    }
    const left =
      node.left.type === 'VAR' || node.left.type === 'NOT'
        ? formatSubExpr(node.left)
        : `(${formatSubExpr(node.left)})`;
    const right =
      node.right.type === 'VAR' || node.right.type === 'NOT'
        ? formatSubExpr(node.right)
        : `(${formatSubExpr(node.right)})`;
    return `${left} ${node.op} ${right}`;
  }

  /**
   * Mengumpulkan daftar sub-ekspresi unik secara post-order untuk kolom tabel kebenaran.
   */
  function collectSubExpressions(ast) {
    const list = [];
    const seen = new Set();

    function walk(node) {
      if (!node || node.type === 'VAR') return;
      if (node.type === 'NOT') {
        walk(node.operand);
      } else {
        walk(node.left);
        walk(node.right);
      }
      const label = formatSubExpr(node);
      if (!seen.has(label)) {
        seen.add(label);
        list.push(label);
      }
    }

    walk(ast);
    return list;
  }

  /**
   * Menghasilkan tabel kebenaran lengkap (2^n baris) beserta klasifikasi logika.
   */
  function buildTruthTable(parsed) {
    const vars = parsed.variables;
    const totalRows = Math.pow(2, vars.length);
    const subCols = collectSubExpressions(parsed.ast);
    const rows = [];
    let trueCount = 0;
    let falseCount = 0;

    for (let r = 0; r < totalRows; r++) {
      const assignment = {};
      for (let v = 0; v < vars.length; v++) {
        // Urutan baku buku ajar: baris pertama semua BENAR (T), terakhir semua SALAH (F)
        const bit = (r >> (vars.length - 1 - v)) & 1;
        assignment[vars[v]] = bit === 0;
      }

      const evalRes = evaluateAST(parsed.ast, assignment);
      if (evalRes.result) trueCount++;
      else falseCount++;

      const intermediates = subCols.map((col) => evalRes.subValues.get(col));
      rows.push({
        index: r + 1,
        assignment,
        intermediates,
        result: evalRes.result,
      });
    }

    let classification = 'Kontingensi';
    let classificationDesc =
      'Ekspresi menghasilkan kombinasi nilai Benar dan Salah bergantung pada nilai kebenaran operan-operannya.';
    if (trueCount === totalRows) {
      classification = 'Tautologi';
      classificationDesc =
        'Ekspresi selalu bernilai BENAR untuk seluruh kemungkinan kombinasi nilai operan.';
    } else if (falseCount === totalRows) {
      classification = 'Kontradiksi';
      classificationDesc =
        'Ekspresi selalu bernilai SALAH untuk seluruh kemungkinan kombinasi nilai operan.';
    }

    return {
      variables: vars,
      subColumns: subCols,
      rows,
      totalRows,
      trueCount,
      falseCount,
      classification,
      classificationDesc,
    };
  }

  /**
   * Membandingkan evaluasi Asosiatif Kanan vs Asosiatif Kiri untuk ekspresi yang sama.
   * Sangat membantu memperlihatkan mengapa tanda kurung penting pada Implikasi > 2 operan.
   */
  function compareAssociativity(input) {
    const rightParsed = parseExpression(input, 'right');
    const leftParsed = parseExpression(input, 'left');
    const vars = rightParsed.variables;
    const totalRows = Math.pow(2, vars.length);
    const differences = [];
    const rowResults = [];

    for (let r = 0; r < totalRows; r++) {
      const assignment = {};
      for (let v = 0; v < vars.length; v++) {
        const bit = (r >> (vars.length - 1 - v)) & 1;
        assignment[vars[v]] = bit === 0;
      }
      const rightVal = evaluateAST(rightParsed.ast, assignment).result;
      const leftVal = evaluateAST(leftParsed.ast, assignment).result;
      const isDiff = rightVal !== leftVal;
      rowResults.push({ index: r + 1, assignment, rightVal, leftVal, isDiff });
      if (isDiff) {
        differences.push({ index: r + 1, assignment, rightVal, leftVal });
      }
    }

    return {
      variables: vars,
      rightParsed,
      leftParsed,
      equivalent: differences.length === 0,
      diffCount: differences.length,
      totalRows,
      differences,
      rowResults,
    };
  }

  global.LogicEngine = {
    MAX_VARIABLES,
    tokenize,
    parseExpression,
    evaluateAST,
    buildTruthTable,
    compareAssociativity,
    formatAST,
    formatSubExpr,
  };
})(window);
