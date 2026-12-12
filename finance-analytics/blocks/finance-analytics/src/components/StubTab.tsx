type Props = {
  title: string
}

export function StubTab({ title }: Props) {
  return (
    <div className="stub">
      <h2>{title}</h2>
      <p>
        Separador reservado para a próxima versão. O filtro de período já fica
        partilhado; os dados desta secção ainda não são carregados (para
        respeitar o rate limit).
      </p>
    </div>
  )
}
