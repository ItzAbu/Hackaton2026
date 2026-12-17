// Codice di esempio nei 15 linguaggi per gli enigmi con codice. Solo server: contiene le correzioni.
// Ogni snippet è scritto a mano; `build` aggiunge solo il minimo per farlo girare (main, import, classe).
import type { Language, LanguageId } from "../types.js";

export const LANGUAGES: Language[] = [
  { id: "python", name: "Python" },
  { id: "javascript", name: "JavaScript" },
  { id: "typescript", name: "TypeScript" },
  { id: "java", name: "Java" },
  { id: "csharp", name: "C#" },
  { id: "cpp", name: "C++" },
  { id: "c", name: "C" },
  { id: "go", name: "Go" },
  { id: "rust", name: "Rust" },
  { id: "php", name: "PHP" },
  { id: "kotlin", name: "Kotlin" },
  { id: "swift", name: "Swift" },
  { id: "ruby", name: "Ruby" },
  { id: "dart", name: "Dart" },
  { id: "scala", name: "Scala" },
];

/** i = import/include, t = funzioni fuori da main, b = corpo (dentro main), raw = frammento da mostrare così com'è */
export interface Src { i?: string; t?: string; b?: string; raw?: string }
export type Snippets = Record<LanguageId, Src>;

const split = (s?: string) => (s ? s.replace(/^\n/, "").replace(/\n$/, "").split("\n") : []);
const indent = (ls: string[], n: number) => ls.map((l) => (l ? " ".repeat(n) + l : l));

export function build(lang: LanguageId, src: Src): string[] {
  if (src.raw !== undefined) return split(src.raw);
  const i = split(src.i), t = split(src.t), b = split(src.b);
  switch (lang) {
    case "java":
      return [...i, "public class Main {", ...indent(t, 4), "    public static void main(String[] args) {", ...indent(b, 8), "    }", "}"];
    case "c":
    case "cpp":
      return [...i, ...t, "int main() {", ...indent(b, 4), "}"];
    case "go":
      return ["package main", ...i, ...t, "func main() {", ...indent(b, 4), "}"];
    case "rust":
      return [...i, ...t, "fn main() {", ...indent(b, 4), "}"];
    case "dart":
      return [...i, ...t, "void main() {", ...indent(b, 2), "}"];
    case "kotlin":
      return [...i, ...t, "fun main() {", ...indent(b, 4), "}"];
    case "scala":
      return [...i, ...t, "@main def run(): Unit =", ...indent(b, 2)];
    default:
      // python, javascript, typescript, csharp (istruzioni di primo livello), php, swift, ruby
      return [...i, ...t, ...b];
  }
}

const s = String.raw;

// st-01: a = 5; b = a + 2; stampa b * 2 -> 14
export const ST01: Snippets = {
  python: { b: s`
a = 5
b = a + 2
print(b * 2)` },
  javascript: { b: s`
let a = 5
let b = a + 2
console.log(b * 2)` },
  typescript: { b: s`
let a: number = 5
let b: number = a + 2
console.log(b * 2)` },
  java: { b: s`
int a = 5;
int b = a + 2;
System.out.println(b * 2);` },
  csharp: { b: s`
int a = 5;
int b = a + 2;
Console.WriteLine(b * 2);` },
  cpp: { i: "#include <iostream>", b: s`
int a = 5;
int b = a + 2;
std::cout << b * 2 << std::endl;` },
  c: { i: "#include <stdio.h>", b: s`
int a = 5;
int b = a + 2;
printf("%d\n", b * 2);` },
  go: { i: 'import "fmt"', b: s`
a := 5
b := a + 2
fmt.Println(b * 2)` },
  rust: { b: s`
let a = 5;
let b = a + 2;
println!("{}", b * 2);` },
  php: { b: s`
$a = 5;
$b = $a + 2;
echo $b * 2;` },
  kotlin: { b: s`
val a = 5
val b = a + 2
println(b * 2)` },
  swift: { b: s`
let a = 5
let b = a + 2
print(b * 2)` },
  ruby: { b: s`
a = 5
b = a + 2
puts b * 2` },
  dart: { b: s`
var a = 5;
var b = a + 2;
print(b * 2);` },
  scala: { b: s`
val a = 5
val b = a + 2
println(b * 2)` },
};

// st-02: n = 10; n -= 4; n *= 3; stampa n -> 18
export const ST02: Snippets = {
  python: { b: s`
n = 10
n -= 4
n *= 3
print(n)` },
  javascript: { b: s`
let n = 10
n -= 4
n *= 3
console.log(n)` },
  typescript: { b: s`
let n: number = 10
n -= 4
n *= 3
console.log(n)` },
  java: { b: s`
int n = 10;
n -= 4;
n *= 3;
System.out.println(n);` },
  csharp: { b: s`
int n = 10;
n -= 4;
n *= 3;
Console.WriteLine(n);` },
  cpp: { i: "#include <iostream>", b: s`
int n = 10;
n -= 4;
n *= 3;
std::cout << n << std::endl;` },
  c: { i: "#include <stdio.h>", b: s`
int n = 10;
n -= 4;
n *= 3;
printf("%d\n", n);` },
  go: { i: 'import "fmt"', b: s`
n := 10
n -= 4
n *= 3
fmt.Println(n)` },
  rust: { b: s`
let mut n = 10;
n -= 4;
n *= 3;
println!("{}", n);` },
  php: { b: s`
$n = 10;
$n -= 4;
$n *= 3;
echo $n;` },
  kotlin: { b: s`
var n = 10
n -= 4
n *= 3
println(n)` },
  swift: { b: s`
var n = 10
n -= 4
n *= 3
print(n)` },
  ruby: { b: s`
n = 10
n -= 4
n *= 3
puts n` },
  dart: { b: s`
var n = 10;
n -= 4;
n *= 3;
print(n);` },
  scala: { b: s`
var n = 10
n -= 4
n *= 3
println(n)` },
};

// st-03: eta = 17, if eta >= 18 "adulto" altrimenti "minorenne"
export const ST03: Snippets = {
  python: { b: s`
eta = 17
if eta >= 18:
    print("adulto")
else:
    print("minorenne")` },
  javascript: { b: s`
let eta = 17
if (eta >= 18) {
  console.log("adulto")
} else {
  console.log("minorenne")
}` },
  typescript: { b: s`
let eta: number = 17
if (eta >= 18) {
  console.log("adulto")
} else {
  console.log("minorenne")
}` },
  java: { b: s`
int eta = 17;
if (eta >= 18) {
    System.out.println("adulto");
} else {
    System.out.println("minorenne");
}` },
  csharp: { b: s`
int eta = 17;
if (eta >= 18)
{
    Console.WriteLine("adulto");
}
else
{
    Console.WriteLine("minorenne");
}` },
  cpp: { i: "#include <iostream>", b: s`
int eta = 17;
if (eta >= 18) {
    std::cout << "adulto" << std::endl;
} else {
    std::cout << "minorenne" << std::endl;
}` },
  c: { i: "#include <stdio.h>", b: s`
int eta = 17;
if (eta >= 18) {
    printf("adulto\n");
} else {
    printf("minorenne\n");
}` },
  go: { i: 'import "fmt"', b: s`
eta := 17
if eta >= 18 {
    fmt.Println("adulto")
} else {
    fmt.Println("minorenne")
}` },
  rust: { b: s`
let eta = 17;
if eta >= 18 {
    println!("adulto");
} else {
    println!("minorenne");
}` },
  php: { b: s`
$eta = 17;
if ($eta >= 18) {
    echo "adulto";
} else {
    echo "minorenne";
}` },
  kotlin: { b: s`
val eta = 17
if (eta >= 18) {
    println("adulto")
} else {
    println("minorenne")
}` },
  swift: { b: s`
let eta = 17
if eta >= 18 {
    print("adulto")
} else {
    print("minorenne")
}` },
  ruby: { b: s`
eta = 17
if eta >= 18
  puts "adulto"
else
  puts "minorenne"
end` },
  dart: { b: s`
var eta = 17;
if (eta >= 18) {
  print('adulto');
} else {
  print('minorenne');
}` },
  scala: { b: s`
val eta = 17
if eta >= 18 then
  println("adulto")
else
  println("minorenne")` },
};

// st-04: stampa totale + sconto invece di totale - sconto (code-fix)
export const ST04: Snippets = {
  python: { b: s`
totale = 10
sconto = 2
print(totale + sconto)` },
  javascript: { b: s`
let totale = 10
let sconto = 2
console.log(totale + sconto)` },
  typescript: { b: s`
let totale: number = 10
let sconto: number = 2
console.log(totale + sconto)` },
  java: { b: s`
int totale = 10;
int sconto = 2;
System.out.println(totale + sconto);` },
  csharp: { b: s`
int totale = 10;
int sconto = 2;
Console.WriteLine(totale + sconto);` },
  cpp: { i: "#include <iostream>", b: s`
int totale = 10;
int sconto = 2;
std::cout << totale + sconto << std::endl;` },
  c: { i: "#include <stdio.h>", b: s`
int totale = 10;
int sconto = 2;
printf("%d\n", totale + sconto);` },
  go: { i: 'import "fmt"', b: s`
totale := 10
sconto := 2
fmt.Println(totale + sconto)` },
  rust: { b: s`
let totale = 10;
let sconto = 2;
println!("{}", totale + sconto);` },
  php: { b: s`
$totale = 10;
$sconto = 2;
echo $totale + $sconto;` },
  kotlin: { b: s`
val totale = 10
val sconto = 2
println(totale + sconto)` },
  swift: { b: s`
let totale = 10
let sconto = 2
print(totale + sconto)` },
  ruby: { b: s`
totale = 10
sconto = 2
puts totale + sconto` },
  dart: { b: s`
var totale = 10;
var sconto = 2;
print(totale + sconto);` },
  scala: { b: s`
val totale = 10
val sconto = 2
println(totale + sconto)` },
};
/** [riga sbagliata, riga corretta] */
export const ST04_FIX: Record<LanguageId, [string, string]> = {
  python: ["print(totale + sconto)", "print(totale - sconto)"],
  javascript: ["console.log(totale + sconto)", "console.log(totale - sconto)"],
  typescript: ["console.log(totale + sconto)", "console.log(totale - sconto)"],
  java: ["System.out.println(totale + sconto);", "System.out.println(totale - sconto);"],
  csharp: ["Console.WriteLine(totale + sconto);", "Console.WriteLine(totale - sconto);"],
  cpp: ["std::cout << totale + sconto << std::endl;", "std::cout << totale - sconto << std::endl;"],
  c: ['printf("%d\\n", totale + sconto);', 'printf("%d\\n", totale - sconto);'],
  go: ["fmt.Println(totale + sconto)", "fmt.Println(totale - sconto)"],
  rust: ['println!("{}", totale + sconto);', 'println!("{}", totale - sconto);'],
  php: ["echo $totale + $sconto;", "echo $totale - $sconto;"],
  kotlin: ["println(totale + sconto)", "println(totale - sconto)"],
  swift: ["print(totale + sconto)", "print(totale - sconto)"],
  ruby: ["puts totale + sconto", "puts totale - sconto"],
  dart: ["print(totale + sconto);", "print(totale - sconto);"],
  scala: ["println(totale + sconto)", "println(totale - sconto)"],
};

// jd-01: somma dei numeri da 1 a 5 -> 15
export const JD01: Snippets = {
  python: { b: s`
somma = 0
for i in range(1, 6):
    somma += i
print(somma)` },
  javascript: { b: s`
let somma = 0
for (let i = 1; i <= 5; i++) {
  somma += i
}
console.log(somma)` },
  typescript: { b: s`
let somma: number = 0
for (let i = 1; i <= 5; i++) {
  somma += i
}
console.log(somma)` },
  java: { b: s`
int somma = 0;
for (int i = 1; i <= 5; i++) {
    somma += i;
}
System.out.println(somma);` },
  csharp: { b: s`
int somma = 0;
for (int i = 1; i <= 5; i++)
{
    somma += i;
}
Console.WriteLine(somma);` },
  cpp: { i: "#include <iostream>", b: s`
int somma = 0;
for (int i = 1; i <= 5; i++) {
    somma += i;
}
std::cout << somma << std::endl;` },
  c: { i: "#include <stdio.h>", b: s`
int somma = 0;
for (int i = 1; i <= 5; i++) {
    somma += i;
}
printf("%d\n", somma);` },
  go: { i: 'import "fmt"', b: s`
somma := 0
for i := 1; i <= 5; i++ {
    somma += i
}
fmt.Println(somma)` },
  rust: { b: s`
let mut somma = 0;
for i in 1..=5 {
    somma += i;
}
println!("{}", somma);` },
  php: { b: s`
$somma = 0;
for ($i = 1; $i <= 5; $i++) {
    $somma += $i;
}
echo $somma;` },
  kotlin: { b: s`
var somma = 0
for (i in 1..5) {
    somma += i
}
println(somma)` },
  swift: { b: s`
var somma = 0
for i in 1...5 {
    somma += i
}
print(somma)` },
  ruby: { b: s`
somma = 0
(1..5).each do |i|
  somma += i
end
puts somma` },
  dart: { b: s`
var somma = 0;
for (var i = 1; i <= 5; i++) {
  somma += i;
}
print(somma);` },
  scala: { b: s`
var somma = 0
for i <- 1 to 5 do
  somma += i
println(somma)` },
};

// jd-02: a = [4, 8, 15, 16]; stampa a[2] + lunghezza -> 19
export const JD02: Snippets = {
  python: { b: s`
a = [4, 8, 15, 16]
print(a[2] + len(a))` },
  javascript: { b: s`
const a = [4, 8, 15, 16]
console.log(a[2] + a.length)` },
  typescript: { b: s`
const a: number[] = [4, 8, 15, 16]
console.log(a[2] + a.length)` },
  java: { b: s`
int[] a = {4, 8, 15, 16};
System.out.println(a[2] + a.length);` },
  csharp: { b: s`
int[] a = { 4, 8, 15, 16 };
Console.WriteLine(a[2] + a.Length);` },
  cpp: { i: "#include <iostream>\n#include <vector>", b: s`
std::vector<int> a = {4, 8, 15, 16};
std::cout << a[2] + a.size() << std::endl;` },
  c: { i: "#include <stdio.h>", b: s`
int a[] = {4, 8, 15, 16};
int n = sizeof(a) / sizeof(a[0]);
printf("%d\n", a[2] + n);` },
  go: { i: 'import "fmt"', b: s`
a := []int{4, 8, 15, 16}
fmt.Println(a[2] + len(a))` },
  rust: { b: s`
let a = [4, 8, 15, 16];
println!("{}", a[2] + a.len());` },
  php: { b: s`
$a = [4, 8, 15, 16];
echo $a[2] + count($a);` },
  kotlin: { b: s`
val a = intArrayOf(4, 8, 15, 16)
println(a[2] + a.size)` },
  swift: { b: s`
let a = [4, 8, 15, 16]
print(a[2] + a.count)` },
  ruby: { b: s`
a = [4, 8, 15, 16]
puts a[2] + a.length` },
  dart: { b: s`
var a = [4, 8, 15, 16];
print(a[2] + a.length);` },
  scala: { b: s`
val a = Array(4, 8, 15, 16)
println(a(2) + a.length)` },
};

// jd-03: il ciclo va una posizione oltre la fine (code-fix)
export const JD03: Snippets = {
  python: { b: s`
nums = [1, 2, 3, 4]
somma = 0
for i in range(len(nums) + 1):
    somma += nums[i]
print(somma)` },
  javascript: { b: s`
const nums = [1, 2, 3, 4]
let somma = 0
for (let i = 0; i <= nums.length; i++) {
  somma += nums[i]
}
console.log(somma)` },
  typescript: { b: s`
const nums: number[] = [1, 2, 3, 4]
let somma: number = 0
for (let i = 0; i <= nums.length; i++) {
  somma += nums[i]
}
console.log(somma)` },
  java: { b: s`
int[] nums = {1, 2, 3, 4};
int somma = 0;
for (int i = 0; i <= nums.length; i++) {
    somma += nums[i];
}
System.out.println(somma);` },
  csharp: { b: s`
int[] nums = { 1, 2, 3, 4 };
int somma = 0;
for (int i = 0; i <= nums.Length; i++)
{
    somma += nums[i];
}
Console.WriteLine(somma);` },
  cpp: { i: "#include <iostream>\n#include <vector>", b: s`
std::vector<int> nums = {1, 2, 3, 4};
int somma = 0;
for (size_t i = 0; i <= nums.size(); i++) {
    somma += nums[i];
}
std::cout << somma << std::endl;` },
  c: { i: "#include <stdio.h>", b: s`
int nums[] = {1, 2, 3, 4};
int n = sizeof(nums) / sizeof(nums[0]);
int somma = 0;
for (int i = 0; i <= n; i++) {
    somma += nums[i];
}
printf("%d\n", somma);` },
  go: { i: 'import "fmt"', b: s`
nums := []int{1, 2, 3, 4}
somma := 0
for i := 0; i <= len(nums); i++ {
    somma += nums[i]
}
fmt.Println(somma)` },
  rust: { b: s`
let nums = [1, 2, 3, 4];
let mut somma = 0;
for i in 0..=nums.len() {
    somma += nums[i];
}
println!("{}", somma);` },
  php: { b: s`
$nums = [1, 2, 3, 4];
$somma = 0;
for ($i = 0; $i <= count($nums); $i++) {
    $somma += $nums[$i];
}
echo $somma;` },
  kotlin: { b: s`
val nums = intArrayOf(1, 2, 3, 4)
var somma = 0
for (i in 0..nums.size) {
    somma += nums[i]
}
println(somma)` },
  swift: { b: s`
let nums = [1, 2, 3, 4]
var somma = 0
for i in 0...nums.count {
    somma += nums[i]
}
print(somma)` },
  ruby: { b: s`
nums = [1, 2, 3, 4]
somma = 0
(0..nums.length).each do |i|
  somma += nums[i]
end
puts somma` },
  dart: { b: s`
var nums = [1, 2, 3, 4];
var somma = 0;
for (var i = 0; i <= nums.length; i++) {
  somma += nums[i];
}
print(somma);` },
  scala: { b: s`
val nums = Array(1, 2, 3, 4)
var somma = 0
for i <- 0 to nums.length do
  somma += nums(i)
println(somma)` },
};
export const JD03_FIX: Record<LanguageId, [string, string, RegExp]> = {
  python: ["for i in range(len(nums) + 1):", "for i in range(len(nums)):", /range\(len\(nums\)\)|range\(0,len\(nums\)\)/],
  javascript: ["for (let i = 0; i <= nums.length; i++) {", "for (let i = 0; i < nums.length; i++) {", /i<nums\.length;|i<=nums\.length-1;/],
  typescript: ["for (let i = 0; i <= nums.length; i++) {", "for (let i = 0; i < nums.length; i++) {", /i<nums\.length;|i<=nums\.length-1;/],
  java: ["for (int i = 0; i <= nums.length; i++) {", "for (int i = 0; i < nums.length; i++) {", /i<nums\.length;|i<=nums\.length-1;/],
  csharp: ["for (int i = 0; i <= nums.Length; i++)", "for (int i = 0; i < nums.Length; i++)", /i<nums\.Length;|i<=nums\.Length-1;/],
  cpp: ["for (size_t i = 0; i <= nums.size(); i++) {", "for (size_t i = 0; i < nums.size(); i++) {", /i<nums\.size\(\);/],
  c: ["for (int i = 0; i <= n; i++) {", "for (int i = 0; i < n; i++) {", /i<n;|i<=n-1;/],
  go: ["for i := 0; i <= len(nums); i++ {", "for i := 0; i < len(nums); i++ {", /i<len\(nums\);|i<=len\(nums\)-1;/],
  rust: ["for i in 0..=nums.len() {", "for i in 0..nums.len() {", /0\.\.nums\.len\(\)|0\.\.=nums\.len\(\)-1/],
  php: ["for ($i = 0; $i <= count($nums); $i++) {", "for ($i = 0; $i < count($nums); $i++) {", /\$i<count\(\$nums\);|\$i<=count\(\$nums\)-1;/],
  kotlin: ["for (i in 0..nums.size) {", "for (i in 0 until nums.size) {", /(0until|0\.\.<)nums\.size|0\.\.nums\.size-1|nums\.indices/],
  swift: ["for i in 0...nums.count {", "for i in 0..<nums.count {", /0\.\.<nums\.count|0\.\.\.nums\.count-1|nums\.indices/],
  ruby: ["(0..nums.length).each do |i|", "(0...nums.length).each do |i|", /0\.\.\.nums\.length|0\.\.nums\.length-1|nums\.length-1/],
  dart: ["for (var i = 0; i <= nums.length; i++) {", "for (var i = 0; i < nums.length; i++) {", /i<nums\.length;|i<=nums\.length-1;/],
  scala: ["for i <- 0 to nums.length do", "for i <- 0 until nums.length do", /0untilnums\.length|0tonums\.length-1/],
};

// jd-04: while che dimezza n finché n > 10, conta i passi -> 4
export const JD04: Snippets = {
  python: { b: s`
n = 100
passi = 0
while n > 10:
    n = n / 2
    passi += 1
print(passi)` },
  javascript: { b: s`
let n = 100
let passi = 0
while (n > 10) {
  n = n / 2
  passi++
}
console.log(passi)` },
  typescript: { b: s`
let n: number = 100
let passi: number = 0
while (n > 10) {
  n = n / 2
  passi++
}
console.log(passi)` },
  java: { b: s`
int n = 100;
int passi = 0;
while (n > 10) {
    n = n / 2;
    passi++;
}
System.out.println(passi);` },
  csharp: { b: s`
int n = 100;
int passi = 0;
while (n > 10)
{
    n = n / 2;
    passi++;
}
Console.WriteLine(passi);` },
  cpp: { i: "#include <iostream>", b: s`
int n = 100;
int passi = 0;
while (n > 10) {
    n = n / 2;
    passi++;
}
std::cout << passi << std::endl;` },
  c: { i: "#include <stdio.h>", b: s`
int n = 100;
int passi = 0;
while (n > 10) {
    n = n / 2;
    passi++;
}
printf("%d\n", passi);` },
  go: { i: 'import "fmt"', b: s`
n := 100
passi := 0
for n > 10 {
    n = n / 2
    passi++
}
fmt.Println(passi)` },
  rust: { b: s`
let mut n = 100;
let mut passi = 0;
while n > 10 {
    n = n / 2;
    passi += 1;
}
println!("{}", passi);` },
  php: { b: s`
$n = 100;
$passi = 0;
while ($n > 10) {
    $n = $n / 2;
    $passi++;
}
echo $passi;` },
  kotlin: { b: s`
var n = 100
var passi = 0
while (n > 10) {
    n = n / 2
    passi++
}
println(passi)` },
  swift: { b: s`
var n = 100
var passi = 0
while n > 10 {
    n = n / 2
    passi += 1
}
print(passi)` },
  ruby: { b: s`
n = 100
passi = 0
while n > 10
  n = n / 2
  passi += 1
end
puts passi` },
  dart: { b: s`
var n = 100;
var passi = 0;
while (n > 10) {
  n = n ~/ 2;
  passi++;
}
print(passi);` },
  scala: { b: s`
var n = 100
var passi = 0
while n > 10 do
  n = n / 2
  passi += 1
println(passi)` },
};

// md-01: inc restituisce x + 1 senza toccare n; stampa inc(n) e n -> "6 5"
export const MD01: Snippets = {
  python: { t: s`
def inc(x):
    y = x + 1
    return y`, b: s`
n = 5
print(inc(n), n)` },
  javascript: { t: s`
function inc(x) {
  const y = x + 1
  return y
}`, b: s`
const n = 5
console.log(inc(n), n)` },
  typescript: { t: s`
function inc(x: number): number {
  const y = x + 1
  return y
}`, b: s`
const n = 5
console.log(inc(n), n)` },
  java: { t: s`
static int inc(int x) {
    int y = x + 1;
    return y;
}`, b: s`
int n = 5;
System.out.println(inc(n) + " " + n);` },
  csharp: { b: s`
int Inc(int x)
{
    int y = x + 1;
    return y;
}
int n = 5;
Console.WriteLine(Inc(n) + " " + n);` },
  cpp: { i: "#include <iostream>", t: s`
int inc(int x) {
    int y = x + 1;
    return y;
}`, b: s`
int n = 5;
std::cout << inc(n) << " " << n << std::endl;` },
  c: { i: "#include <stdio.h>", t: s`
int inc(int x) {
    int y = x + 1;
    return y;
}`, b: s`
int n = 5;
printf("%d %d\n", inc(n), n);` },
  go: { i: 'import "fmt"', t: s`
func inc(x int) int {
    y := x + 1
    return y
}`, b: s`
n := 5
fmt.Println(inc(n), n)` },
  rust: { t: s`
fn inc(x: i32) -> i32 {
    let y = x + 1;
    y
}`, b: s`
let n = 5;
println!("{} {}", inc(n), n);` },
  php: { t: s`
function inc($x) {
    $y = $x + 1;
    return $y;
}`, b: s`
$n = 5;
echo inc($n) . " " . $n;` },
  kotlin: { t: s`
fun inc(x: Int): Int {
    val y = x + 1
    return y
}`, b: s`
val n = 5
println(inc(n).toString() + " " + n)` },
  swift: { t: s`
func inc(_ x: Int) -> Int {
    let y = x + 1
    return y
}`, b: s`
let n = 5
print(inc(n), n)` },
  ruby: { t: s`
def inc(x)
  y = x + 1
  y
end`, b: s`
n = 5
puts "#{inc(n)} #{n}"` },
  dart: { t: s`
int inc(int x) {
  int y = x + 1;
  return y;
}`, b: s`
var n = 5;
print(inc(n).toString() + ' ' + n.toString());` },
  scala: { t: s`
def inc(x: Int): Int =
  val y = x + 1
  y`, b: s`
val n = 5
println(inc(n).toString + " " + n)` },
};

// md-02: cortocircuito di && -> controlla(0) stampa "no", senza dividere per zero
export const MD02: Snippets = {
  python: { t: s`
def controlla(x):
    if x != 0 and 10 / x > 1:
        return "si"
    return "no"`, b: "print(controlla(0))" },
  javascript: { t: s`
function controlla(x) {
  if (x !== 0 && 10 / x > 1) {
    return "si"
  }
  return "no"
}`, b: "console.log(controlla(0))" },
  typescript: { t: s`
function controlla(x: number): string {
  if (x !== 0 && 10 / x > 1) {
    return "si"
  }
  return "no"
}`, b: "console.log(controlla(0))" },
  java: { t: s`
static String controlla(int x) {
    if (x != 0 && 10 / x > 1) {
        return "si";
    }
    return "no";
}`, b: "System.out.println(controlla(0));" },
  csharp: { b: s`
string Controlla(int x)
{
    if (x != 0 && 10 / x > 1)
    {
        return "si";
    }
    return "no";
}
Console.WriteLine(Controlla(0));` },
  cpp: { i: "#include <iostream>", t: s`
const char* controlla(int x) {
    if (x != 0 && 10 / x > 1) {
        return "si";
    }
    return "no";
}`, b: "std::cout << controlla(0) << std::endl;" },
  c: { i: "#include <stdio.h>", t: s`
const char *controlla(int x) {
    if (x != 0 && 10 / x > 1) {
        return "si";
    }
    return "no";
}`, b: s`printf("%s\n", controlla(0));` },
  go: { i: 'import "fmt"', t: s`
func controlla(x int) string {
    if x != 0 && 10/x > 1 {
        return "si"
    }
    return "no"
}`, b: "fmt.Println(controlla(0))" },
  rust: { t: s`
fn controlla(x: i32) -> &'static str {
    if x != 0 && 10 / x > 1 {
        return "si";
    }
    "no"
}`, b: s`println!("{}", controlla(0));` },
  php: { t: s`
function controlla($x) {
    if ($x != 0 && 10 / $x > 1) {
        return "si";
    }
    return "no";
}`, b: "echo controlla(0);" },
  kotlin: { t: s`
fun controlla(x: Int): String {
    if (x != 0 && 10 / x > 1) {
        return "si"
    }
    return "no"
}`, b: "println(controlla(0))" },
  swift: { t: s`
func controlla(_ x: Int) -> String {
    if x != 0 && 10 / x > 1 {
        return "si"
    }
    return "no"
}`, b: "print(controlla(0))" },
  ruby: { t: s`
def controlla(x)
  if x != 0 && 10 / x > 1
    return "si"
  end
  "no"
end`, b: "puts controlla(0)" },
  dart: { t: s`
String controlla(int x) {
  if (x != 0 && 10 / x > 1) {
    return 'si';
  }
  return 'no';
}`, b: "print(controlla(0));" },
  scala: { t: s`
def controlla(x: Int): String =
  if x != 0 && 10 / x > 1 then "si" else "no"`, b: "println(controlla(0))" },
};

// md-03: cicli annidati, c++ nel ciclo interno -> 15
export const MD03: Snippets = {
  python: { b: s`
c = 0
for i in range(6):
    for j in range(i):
        c += 1
print(c)` },
  javascript: { b: s`
let c = 0
for (let i = 0; i < 6; i++) {
  for (let j = 0; j < i; j++) {
    c++
  }
}
console.log(c)` },
  typescript: { b: s`
let c: number = 0
for (let i = 0; i < 6; i++) {
  for (let j = 0; j < i; j++) {
    c++
  }
}
console.log(c)` },
  java: { b: s`
int c = 0;
for (int i = 0; i < 6; i++) {
    for (int j = 0; j < i; j++) {
        c++;
    }
}
System.out.println(c);` },
  csharp: { b: s`
int c = 0;
for (int i = 0; i < 6; i++)
{
    for (int j = 0; j < i; j++)
    {
        c++;
    }
}
Console.WriteLine(c);` },
  cpp: { i: "#include <iostream>", b: s`
int c = 0;
for (int i = 0; i < 6; i++) {
    for (int j = 0; j < i; j++) {
        c++;
    }
}
std::cout << c << std::endl;` },
  c: { i: "#include <stdio.h>", b: s`
int c = 0;
for (int i = 0; i < 6; i++) {
    for (int j = 0; j < i; j++) {
        c++;
    }
}
printf("%d\n", c);` },
  go: { i: 'import "fmt"', b: s`
c := 0
for i := 0; i < 6; i++ {
    for j := 0; j < i; j++ {
        c++
    }
}
fmt.Println(c)` },
  rust: { b: s`
let mut c = 0;
for i in 0..6 {
    for _j in 0..i {
        c += 1;
    }
}
println!("{}", c);` },
  php: { b: s`
$c = 0;
for ($i = 0; $i < 6; $i++) {
    for ($j = 0; $j < $i; $j++) {
        $c++;
    }
}
echo $c;` },
  kotlin: { b: s`
var c = 0
for (i in 0 until 6) {
    for (j in 0 until i) {
        c++
    }
}
println(c)` },
  swift: { b: s`
var c = 0
for i in 0..<6 {
    for _ in 0..<i {
        c += 1
    }
}
print(c)` },
  ruby: { b: s`
c = 0
6.times do |i|
  i.times do
    c += 1
  end
end
puts c` },
  dart: { b: s`
var c = 0;
for (var i = 0; i < 6; i++) {
  for (var j = 0; j < i; j++) {
    c++;
  }
}
print(c);` },
  scala: { b: s`
var c = 0
for i <- 0 until 6 do
  for j <- 0 until i do
    c += 1
println(c)` },
};

// md-04: fattoriale di 5 parte da 0 invece di 1 (code-fix)
export const MD04: Snippets = {
  python: { b: s`
fatt = 0
for i in range(1, 6):
    fatt *= i
print(fatt)` },
  javascript: { b: s`
let fatt = 0
for (let i = 1; i <= 5; i++) {
  fatt *= i
}
console.log(fatt)` },
  typescript: { b: s`
let fatt: number = 0
for (let i = 1; i <= 5; i++) {
  fatt *= i
}
console.log(fatt)` },
  java: { b: s`
int fatt = 0;
for (int i = 1; i <= 5; i++) {
    fatt *= i;
}
System.out.println(fatt);` },
  csharp: { b: s`
int fatt = 0;
for (int i = 1; i <= 5; i++)
{
    fatt *= i;
}
Console.WriteLine(fatt);` },
  cpp: { i: "#include <iostream>", b: s`
int fatt = 0;
for (int i = 1; i <= 5; i++) {
    fatt *= i;
}
std::cout << fatt << std::endl;` },
  c: { i: "#include <stdio.h>", b: s`
int fatt = 0;
for (int i = 1; i <= 5; i++) {
    fatt *= i;
}
printf("%d\n", fatt);` },
  go: { i: 'import "fmt"', b: s`
fatt := 0
for i := 1; i <= 5; i++ {
    fatt *= i
}
fmt.Println(fatt)` },
  rust: { b: s`
let mut fatt = 0;
for i in 1..=5 {
    fatt *= i;
}
println!("{}", fatt);` },
  php: { b: s`
$fatt = 0;
for ($i = 1; $i <= 5; $i++) {
    $fatt *= $i;
}
echo $fatt;` },
  kotlin: { b: s`
var fatt = 0
for (i in 1..5) {
    fatt *= i
}
println(fatt)` },
  swift: { b: s`
var fatt = 0
for i in 1...5 {
    fatt *= i
}
print(fatt)` },
  ruby: { b: s`
fatt = 0
(1..5).each do |i|
  fatt *= i
end
puts fatt` },
  dart: { b: s`
var fatt = 0;
for (var i = 1; i <= 5; i++) {
  fatt *= i;
}
print(fatt);` },
  scala: { b: s`
var fatt = 0
for i <- 1 to 5 do
  fatt *= i
println(fatt)` },
};
export const MD04_FIX: Record<LanguageId, [string, string]> = {
  python: ["fatt = 0", "fatt = 1"],
  javascript: ["let fatt = 0", "let fatt = 1"],
  typescript: ["let fatt: number = 0", "let fatt: number = 1"],
  java: ["int fatt = 0;", "int fatt = 1;"],
  csharp: ["int fatt = 0;", "int fatt = 1;"],
  cpp: ["int fatt = 0;", "int fatt = 1;"],
  c: ["int fatt = 0;", "int fatt = 1;"],
  go: ["fatt := 0", "fatt := 1"],
  rust: ["let mut fatt = 0;", "let mut fatt = 1;"],
  php: ["$fatt = 0;", "$fatt = 1;"],
  kotlin: ["var fatt = 0", "var fatt = 1"],
  swift: ["var fatt = 0", "var fatt = 1"],
  ruby: ["fatt = 0", "fatt = 1"],
  dart: ["var fatt = 0;", "var fatt = 1;"],
  scala: ["var fatt = 0", "var fatt = 1"],
};
export const MD04_ACCEPT = /fatt(:\w+)?:?=1(?!\d)/;

// sd-01: ricorsione, f(6) -> 13
export const SD01: Snippets = {
  python: { t: s`
def f(n):
    if n <= 1:
        return 1
    return f(n - 1) + f(n - 2)`, b: "print(f(6))" },
  javascript: { t: s`
function f(n) {
  if (n <= 1) return 1
  return f(n - 1) + f(n - 2)
}`, b: "console.log(f(6))" },
  typescript: { t: s`
function f(n: number): number {
  if (n <= 1) return 1
  return f(n - 1) + f(n - 2)
}`, b: "console.log(f(6))" },
  java: { t: s`
static int f(int n) {
    if (n <= 1) return 1;
    return f(n - 1) + f(n - 2);
}`, b: "System.out.println(f(6));" },
  csharp: { b: s`
int F(int n)
{
    if (n <= 1) return 1;
    return F(n - 1) + F(n - 2);
}
Console.WriteLine(F(6));` },
  cpp: { i: "#include <iostream>", t: s`
int f(int n) {
    if (n <= 1) return 1;
    return f(n - 1) + f(n - 2);
}`, b: "std::cout << f(6) << std::endl;" },
  c: { i: "#include <stdio.h>", t: s`
int f(int n) {
    if (n <= 1) return 1;
    return f(n - 1) + f(n - 2);
}`, b: s`printf("%d\n", f(6));` },
  go: { i: 'import "fmt"', t: s`
func f(n int) int {
    if n <= 1 {
        return 1
    }
    return f(n-1) + f(n-2)
}`, b: "fmt.Println(f(6))" },
  rust: { t: s`
fn f(n: u32) -> u32 {
    if n <= 1 {
        return 1;
    }
    f(n - 1) + f(n - 2)
}`, b: s`println!("{}", f(6));` },
  php: { t: s`
function f($n) {
    if ($n <= 1) return 1;
    return f($n - 1) + f($n - 2);
}`, b: "echo f(6);" },
  kotlin: { t: s`
fun f(n: Int): Int {
    if (n <= 1) return 1
    return f(n - 1) + f(n - 2)
}`, b: "println(f(6))" },
  swift: { t: s`
func f(_ n: Int) -> Int {
    if n <= 1 { return 1 }
    return f(n - 1) + f(n - 2)
}`, b: "print(f(6))" },
  ruby: { t: s`
def f(n)
  return 1 if n <= 1
  f(n - 1) + f(n - 2)
end`, b: "puts f(6)" },
  dart: { t: s`
int f(int n) {
  if (n <= 1) return 1;
  return f(n - 1) + f(n - 2);
}`, b: "print(f(6));" },
  scala: { t: s`
def f(n: Int): Int =
  if n <= 1 then 1
  else f(n - 1) + f(n - 2)`, b: "println(f(6))" },
};

// sd-02: algoritmo di Euclide, mcd(48, 18) -> 6
export const SD02: Snippets = {
  python: { t: s`
def mcd(a, b):
    while b != 0:
        a, b = b, a % b
    return a`, b: "print(mcd(48, 18))" },
  javascript: { t: s`
function mcd(a, b) {
  while (b !== 0) {
    const t = b
    b = a % b
    a = t
  }
  return a
}`, b: "console.log(mcd(48, 18))" },
  typescript: { t: s`
function mcd(a: number, b: number): number {
  while (b !== 0) {
    const t = b
    b = a % b
    a = t
  }
  return a
}`, b: "console.log(mcd(48, 18))" },
  java: { t: s`
static int mcd(int a, int b) {
    while (b != 0) {
        int t = b;
        b = a % b;
        a = t;
    }
    return a;
}`, b: "System.out.println(mcd(48, 18));" },
  csharp: { b: s`
int Mcd(int a, int b)
{
    while (b != 0)
    {
        int t = b;
        b = a % b;
        a = t;
    }
    return a;
}
Console.WriteLine(Mcd(48, 18));` },
  cpp: { i: "#include <iostream>", t: s`
int mcd(int a, int b) {
    while (b != 0) {
        int t = b;
        b = a % b;
        a = t;
    }
    return a;
}`, b: "std::cout << mcd(48, 18) << std::endl;" },
  c: { i: "#include <stdio.h>", t: s`
int mcd(int a, int b) {
    while (b != 0) {
        int t = b;
        b = a % b;
        a = t;
    }
    return a;
}`, b: s`printf("%d\n", mcd(48, 18));` },
  go: { i: 'import "fmt"', t: s`
func mcd(a, b int) int {
    for b != 0 {
        a, b = b, a%b
    }
    return a
}`, b: "fmt.Println(mcd(48, 18))" },
  rust: { t: s`
fn mcd(mut a: u32, mut b: u32) -> u32 {
    while b != 0 {
        let t = b;
        b = a % b;
        a = t;
    }
    a
}`, b: s`println!("{}", mcd(48, 18));` },
  php: { t: s`
function mcd($a, $b) {
    while ($b != 0) {
        $t = $b;
        $b = $a % $b;
        $a = $t;
    }
    return $a;
}`, b: "echo mcd(48, 18);" },
  kotlin: { t: s`
fun mcd(x: Int, y: Int): Int {
    var a = x
    var b = y
    while (b != 0) {
        val t = b
        b = a % b
        a = t
    }
    return a
}`, b: "println(mcd(48, 18))" },
  swift: { t: s`
func mcd(_ x: Int, _ y: Int) -> Int {
    var a = x
    var b = y
    while b != 0 {
        let t = b
        b = a % b
        a = t
    }
    return a
}`, b: "print(mcd(48, 18))" },
  ruby: { t: s`
def mcd(a, b)
  while b != 0
    a, b = b, a % b
  end
  a
end`, b: "puts mcd(48, 18)" },
  dart: { t: s`
int mcd(int a, int b) {
  while (b != 0) {
    int t = b;
    b = a % b;
    a = t;
  }
  return a;
}`, b: "print(mcd(48, 18));" },
  scala: { t: s`
def mcd(x: Int, y: Int): Int =
  var a = x
  var b = y
  while b != 0 do
    val t = b
    b = a % b
    a = t
  a`, b: "println(mcd(48, 18))" },
};

// sd-03: massimo di una lista di numeri negativi, parte da 0 (code-fix)
export const SD03: Snippets = {
  python: { t: s`
def massimo(nums):
    m = 0
    for x in nums:
        if x > m:
            m = x
    return m`, b: "print(massimo([-5, -2, -9]))" },
  javascript: { t: s`
function massimo(nums) {
  let m = 0
  for (const x of nums) {
    if (x > m) {
      m = x
    }
  }
  return m
}`, b: "console.log(massimo([-5, -2, -9]))" },
  typescript: { t: s`
function massimo(nums: number[]): number {
  let m = 0
  for (const x of nums) {
    if (x > m) {
      m = x
    }
  }
  return m
}`, b: "console.log(massimo([-5, -2, -9]))" },
  java: { t: s`
static int massimo(int[] nums) {
    int m = 0;
    for (int x : nums) {
        if (x > m) {
            m = x;
        }
    }
    return m;
}`, b: s`
int[] voti = {-5, -2, -9};
System.out.println(massimo(voti));` },
  csharp: { b: s`
int Massimo(int[] nums)
{
    int m = 0;
    foreach (int x in nums)
    {
        if (x > m)
        {
            m = x;
        }
    }
    return m;
}
Console.WriteLine(Massimo(new[] { -5, -2, -9 }));` },
  cpp: { i: "#include <iostream>\n#include <vector>", t: s`
int massimo(const std::vector<int>& nums) {
    int m = 0;
    for (int x : nums) {
        if (x > m) {
            m = x;
        }
    }
    return m;
}`, b: "std::cout << massimo({-5, -2, -9}) << std::endl;" },
  c: { i: "#include <stdio.h>", t: s`
int massimo(const int nums[], int n) {
    int m = 0;
    for (int i = 0; i < n; i++) {
        if (nums[i] > m) {
            m = nums[i];
        }
    }
    return m;
}`, b: s`
int voti[] = {-5, -2, -9};
printf("%d\n", massimo(voti, 3));` },
  go: { i: 'import "fmt"', t: s`
func massimo(nums []int) int {
    m := 0
    for _, x := range nums {
        if x > m {
            m = x
        }
    }
    return m
}`, b: "fmt.Println(massimo([]int{-5, -2, -9}))" },
  rust: { t: s`
fn massimo(nums: &[i32]) -> i32 {
    let mut m = 0;
    for &x in nums {
        if x > m {
            m = x;
        }
    }
    m
}`, b: s`println!("{}", massimo(&[-5, -2, -9]));` },
  php: { t: s`
function massimo($nums) {
    $m = 0;
    foreach ($nums as $x) {
        if ($x > $m) {
            $m = $x;
        }
    }
    return $m;
}`, b: "echo massimo([-5, -2, -9]);" },
  kotlin: { t: s`
fun massimo(nums: List<Int>): Int {
    var m = 0
    for (x in nums) {
        if (x > m) {
            m = x
        }
    }
    return m
}`, b: "println(massimo(listOf(-5, -2, -9)))" },
  swift: { t: s`
func massimo(_ nums: [Int]) -> Int {
    var m = 0
    for x in nums {
        if x > m {
            m = x
        }
    }
    return m
}`, b: "print(massimo([-5, -2, -9]))" },
  ruby: { t: s`
def massimo(nums)
  m = 0
  nums.each do |x|
    m = x if x > m
  end
  m
end`, b: "puts massimo([-5, -2, -9])" },
  dart: { t: s`
int massimo(List<int> nums) {
  var m = 0;
  for (var x in nums) {
    if (x > m) {
      m = x;
    }
  }
  return m;
}`, b: "print(massimo([-5, -2, -9]));" },
  scala: { t: s`
def massimo(nums: List[Int]): Int =
  var m = 0
  for x <- nums do
    if x > m then m = x
  m`, b: "println(massimo(List(-5, -2, -9)))" },
};
export const SD03_FIX: Record<LanguageId, [string, string]> = {
  python: ["m = 0", "m = nums[0]"],
  javascript: ["let m = 0", "let m = nums[0]"],
  typescript: ["let m = 0", "let m = nums[0]"],
  java: ["int m = 0;", "int m = nums[0];"],
  csharp: ["int m = 0;", "int m = nums[0];"],
  cpp: ["int m = 0;", "int m = nums[0];"],
  c: ["int m = 0;", "int m = nums[0];"],
  go: ["m := 0", "m := nums[0]"],
  rust: ["let mut m = 0;", "let mut m = nums[0];"],
  php: ["$m = 0;", "$m = $nums[0];"],
  kotlin: ["var m = 0", "var m = nums[0]"],
  swift: ["var m = 0", "var m = nums[0]"],
  ruby: ["m = 0", "m = nums[0]"],
  dart: ["var m = 0;", "var m = nums[0];"],
  scala: ["var m = 0", "var m = nums(0)"],
};
export const SD03_ACCEPT = /\[0\]|\(0\)|first|min|inf/i;

// tl-01: query SQL costruita concatenando il testo dell'utente (choice)
export const TL01: Snippets = {
  python: { raw: s`
def trova(nome):
    q = "SELECT * FROM utenti WHERE nome = '" + nome + "'"
    return db.execute(q)` },
  javascript: { raw: s`
function trova(nome) {
  const q = "SELECT * FROM utenti WHERE nome = '" + nome + "'"
  return db.query(q)
}` },
  typescript: { raw: s`
function trova(nome: string) {
  const q = "SELECT * FROM utenti WHERE nome = '" + nome + "'"
  return db.query(q)
}` },
  java: { raw: s`
ResultSet trova(String nome) throws SQLException {
    String q = "SELECT * FROM utenti WHERE nome = '" + nome + "'";
    return conn.createStatement().executeQuery(q);
}` },
  csharp: { raw: s`
SqlDataReader Trova(string nome)
{
    var q = "SELECT * FROM utenti WHERE nome = '" + nome + "'";
    return new SqlCommand(q, conn).ExecuteReader();
}` },
  cpp: { raw: s`
void trova(const std::string& nome) {
    std::string q = "SELECT * FROM utenti WHERE nome = '" + nome + "'";
    db.query(q);
}` },
  c: { raw: s`
void trova(const char *nome) {
    char q[256];
    snprintf(q, sizeof q, "SELECT * FROM utenti WHERE nome = '%s'", nome);
    db_query(q);
}` },
  go: { raw: s`
func trova(nome string) {
    q := "SELECT * FROM utenti WHERE nome = '" + nome + "'"
    db.Query(q)
}` },
  rust: { raw: s`
fn trova(nome: &str) {
    let q = format!("SELECT * FROM utenti WHERE nome = '{}'", nome);
    db.query(&q);
}` },
  php: { raw: s`
function trova($nome) {
    $q = "SELECT * FROM utenti WHERE nome = '" . $nome . "'";
    return $db->query($q);
}` },
  kotlin: { raw: s`
fun trova(nome: String) {
    val q = "SELECT * FROM utenti WHERE nome = '" + nome + "'"
    db.query(q)
}` },
  swift: { raw: s`
func trova(_ nome: String) {
    let q = "SELECT * FROM utenti WHERE nome = '" + nome + "'"
    db.query(q)
}` },
  ruby: { raw: s`
def trova(nome)
  q = "SELECT * FROM utenti WHERE nome = '" + nome + "'"
  db.query(q)
end` },
  dart: { raw: s`
void trova(String nome) {
  var q = "SELECT * FROM utenti WHERE nome = '" + nome + "'";
  db.query(q);
}` },
  scala: { raw: s`
def trova(nome: String): Unit =
  val q = "SELECT * FROM utenti WHERE nome = '" + nome + "'"
  db.query(q)` },
};

// tl-02: la password finisce nei log (code-fix)
export const TL02: Snippets = {
  python: { raw: s`
def accedi(utente, password):
    log.info("login di " + utente + " con password " + password)
    return verifica(utente, password)` },
  javascript: { raw: s`
function accedi(utente, password) {
  console.log("login di " + utente + " con password " + password)
  return verifica(utente, password)
}` },
  typescript: { raw: s`
function accedi(utente: string, password: string): boolean {
  console.log("login di " + utente + " con password " + password)
  return verifica(utente, password)
}` },
  java: { raw: s`
boolean accedi(String utente, String password) {
    log.info("login di " + utente + " con password " + password);
    return verifica(utente, password);
}` },
  csharp: { raw: s`
bool Accedi(string utente, string password)
{
    log.Info("login di " + utente + " con password " + password);
    return Verifica(utente, password);
}` },
  cpp: { raw: s`
bool accedi(const std::string& utente, const std::string& password) {
    std::cout << "login di " << utente << " con password " << password << std::endl;
    return verifica(utente, password);
}` },
  c: { raw: s`
int accedi(const char *utente, const char *password) {
    printf("login di %s con password %s\n", utente, password);
    return verifica(utente, password);
}` },
  go: { raw: s`
func accedi(utente, password string) bool {
    log.Println("login di", utente, "con password", password)
    return verifica(utente, password)
}` },
  rust: { raw: s`
fn accedi(utente: &str, password: &str) -> bool {
    println!("login di {} con password {}", utente, password);
    verifica(utente, password)
}` },
  php: { raw: s`
function accedi($utente, $password) {
    error_log("login di " . $utente . " con password " . $password);
    return verifica($utente, $password);
}` },
  kotlin: { raw: s`
fun accedi(utente: String, password: String): Boolean {
    println("login di " + utente + " con password " + password)
    return verifica(utente, password)
}` },
  swift: { raw: s`
func accedi(_ utente: String, _ password: String) -> Bool {
    print("login di " + utente + " con password " + password)
    return verifica(utente, password)
}` },
  ruby: { raw: s`
def accedi(utente, password)
  logger.info("login di " + utente + " con password " + password)
  verifica(utente, password)
end` },
  dart: { raw: s`
bool accedi(String utente, String password) {
  print('login di ' + utente + ' con password ' + password);
  return verifica(utente, password);
}` },
  scala: { raw: s`
def accedi(utente: String, password: String): Boolean =
  println("login di " + utente + " con password " + password)
  verifica(utente, password)` },
};
export const TL02_FIX: Record<LanguageId, [string, string]> = {
  python: ['log.info("login di " + utente + " con password " + password)', 'log.info("login di " + utente)'],
  javascript: ['console.log("login di " + utente + " con password " + password)', 'console.log("login di " + utente)'],
  typescript: ['console.log("login di " + utente + " con password " + password)', 'console.log("login di " + utente)'],
  java: ['log.info("login di " + utente + " con password " + password);', 'log.info("login di " + utente);'],
  csharp: ['log.Info("login di " + utente + " con password " + password);', 'log.Info("login di " + utente);'],
  cpp: ['std::cout << "login di " << utente << " con password " << password << std::endl;', 'std::cout << "login di " << utente << std::endl;'],
  c: ['printf("login di %s con password %s\\n", utente, password);', 'printf("login di %s\\n", utente);'],
  go: ['log.Println("login di", utente, "con password", password)', 'log.Println("login di", utente)'],
  rust: ['println!("login di {} con password {}", utente, password);', 'println!("login di {}", utente);'],
  php: ['error_log("login di " . $utente . " con password " . $password);', 'error_log("login di " . $utente);'],
  kotlin: ['println("login di " + utente + " con password " + password)', 'println("login di " + utente)'],
  swift: ['print("login di " + utente + " con password " + password)', 'print("login di " + utente)'],
  ruby: ['logger.info("login di " + utente + " con password " + password)', 'logger.info("login di " + utente)'],
  dart: ["print('login di ' + utente + ' con password ' + password);", "print('login di ' + utente);"],
  scala: ['println("login di " + utente + " con password " + password)', 'println("login di " + utente)'],
};
export const TL02_ACCEPT = /^(?!.*password).*utente/i;
