
(async () => {
    const $ = id => document.getElementById(id);
    const status = $('status');
    const page = document.body.dataset.page;
    const cfg = window.tonicoDeliveryConfig;

    // Endereços compatíveis com o Live Server
    const LOGIN_URL = '/login.html';
    const CONTA_URL = '/minha-conta.html';

    const msg = texto => {
        if (status) status.textContent = texto;
    };

    // Verificar configuração do Supabase
    if (!cfg?.url || !cfg.publicKey || !window.supabase) {
        msg('Serviço indisponível. Tente novamente.');

        document.querySelectorAll('button').forEach(b => {
            b.disabled = true;
        });

        return;
    }

    const client = window.supabase.createClient(
        cfg.url,
        cfg.publicKey
    );

    // ==========================================
    // MINHA CONTA
    // ==========================================

    if (page === 'minha-conta') {

        $('perfil').hidden = true;

        const { data, error } = await client.auth.getUser();

        if (error || !data?.user) {
            location.replace(LOGIN_URL);
            return;
        }

        const u = data.user;

        $('nome').textContent =
            u.user_metadata?.nome || 'Olá!';

        $('email').textContent =
            u.email || '';

        $('telefone').textContent =
            u.user_metadata?.telefone || '';

        $('perfil').hidden = false;

        // Encerrar sessão
        $('sair').onclick = async () => {

            const botao = $('sair');

            botao.disabled = true;
            msg('Encerrando sua sessão...');

            try {
                const { error } = await client.auth.signOut({
                    scope: 'local'
                });

                if (error) throw error;

                // Confirmar encerramento da sessão
                const { data, error: sessionError } =
                    await client.auth.getSession();

                if (sessionError) throw sessionError;

                if (data?.session) {
                    throw new Error('Sessão ainda ativa.');
                }

                // Ocultar informações do cliente
                $('perfil').hidden = true;
                $('nome').textContent = '';
                $('email').textContent = '';
                $('telefone').textContent = '';

                location.replace(LOGIN_URL);

            } catch (error) {

                console.error('Erro ao sair:', error);

                msg(
                    'Não foi possível confirmar a saída. ' +
                    'Tente novamente.'
                );

            } finally {
                botao.disabled = false;
            }
        };

        // Revalidar acesso ao retornar pelo navegador
        window.addEventListener('pageshow', async event => {
            if (event.persisted) {

                $('perfil').hidden = true;

                const { data, error } =
                    await client.auth.getUser();

                if (error || !data?.user) {
                    location.replace(LOGIN_URL);
                } else {
                    $('perfil').hidden = false;
                }
            }
        });

        return;
    }

    // ==========================================
    // CADASTRO E LOGIN
    // ==========================================

    const form = $('solicitar');
    const verify = $('verificar');

    if (!form || !verify) return;

    let email = '';

    // Solicitar código por e-mail
    form.onsubmit = async e => {

        e.preventDefault();

        const b = form.querySelector('button');

        b.disabled = true;

        msg('Enviando código...');

        email = form.elements.email.value.trim();

        const cadastro = page === 'cadastro';

        try {

            const options = {
                shouldCreateUser: cadastro
            };

            if (cadastro) {
                options.data = {
                    nome: form.elements.nome.value.trim(),
                    telefone: form.elements.telefone.value.trim(),
                    privacidade_aceita: true
                };
            }

            const { error } =
                await client.auth.signInWithOtp({
                    email,
                    options
                });

            if (error) throw error;

            form.hidden = true;
            verify.hidden = false;

            msg(
                'Se o endereço estiver habilitado, ' +
                'você receberá um código. ' +
                'Confira também o spam.'
            );

            verify.elements.codigo.focus();

        } catch (error) {

            console.error('Erro ao enviar código:', error);

            msg(
                'Não foi possível enviar o código. ' +
                'Confira o e-mail e tente novamente mais tarde.'
            );

        } finally {
            b.disabled = false;
        }
    };

    // ==========================================
    // CONFIRMAR CÓDIGO DE SEIS DÍGITOS
    // ==========================================

    verify.onsubmit = async e => {

        e.preventDefault();

        const b = verify.querySelector('button');
        const codigo = verify.elements.codigo.value.trim();

        if (!/^\d{6}$/.test(codigo)) {
            msg('Digite o código de seis dígitos recebido.');
            return;
        }

        b.disabled = true;

        msg('Confirmando acesso...');

        try {

            const { data, error } =
                await client.auth.verifyOtp({
                    email,
                    token: codigo,
                    type: 'email'
                });

            if (error) throw error;

            if (!data?.session) {
                throw new Error('Sessão não iniciada.');
            }

            location.replace(CONTA_URL);

        } catch (error) {

            console.error('Erro na autenticação:', error);

            msg(
                'Código inválido ou expirado. ' +
                'Confira ou solicite outro.'
            );

        } finally {
            b.disabled = false;
        }
    };

    // Alterar e-mail ou solicitar novo código
    $('voltar').onclick = () => {

        verify.reset();

        verify.hidden = true;
        form.hidden = false;

        msg('');

        form.elements.email.focus();
    };

})();
