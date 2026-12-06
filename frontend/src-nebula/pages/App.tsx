import { ProjectStatus } from '../components/ProjectStatus';

export function App() {
  return (
    <main>
      <h1>衣山有你</h1>
      <p>你的私人衣橱与搭配助手</p>
      <section aria-label="星云搭配">
        <h2>穿搭星云</h2>
        <p>短按衣物查看属性，长按进入星云搭配；选好后可直接发起试衣。</p>
        <a className="nebula-entry" href="/assets/nebula/index.html">打开星云搭配</a>
      </section>
      <ProjectStatus />
    </main>
  );
}
