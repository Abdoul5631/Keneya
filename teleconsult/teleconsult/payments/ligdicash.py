"""Client LigdiCash — utilise le SDK officiel ligdicash."""
import logging
import ligdicash as ldc
from django.conf import settings

logger = logging.getLogger(__name__)


class LigdiCashError(Exception):
    pass


def _configure():
    ldc.api_key    = getattr(settings, 'LIGDICASH_APP_KEY', '')
    ldc.auth_token = getattr(settings, 'LIGDICASH_AUTH_TOKEN', '')
    ldc.platform   = getattr(settings, 'LIGDICASH_PLATFORM', 'live')
    if not ldc.api_key or not ldc.auth_token:
        raise LigdiCashError("Clés LigdiCash non configurées (LIGDICASH_APP_KEY / LIGDICASH_AUTH_TOKEN).")


def initier_paiement(montant, description, customer_email, paiement_id, request=None):
    """
    Crée une demande de paiement LigdiCash avec redirection.
    Retourne {'token': str, 'redirect_url': str}.
    """
    _configure()
    frontend_base = getattr(settings, 'KENEYA_FRONTEND_URL', 'http://localhost:3000')
    base          = getattr(settings, 'KENEYA_BASE_URL',     'http://localhost:8000')

    invoice = ldc.Invoice(
        currency='xof',
        description=description,
        customer_email=customer_email,
        store_name='Keneya',
        store_website_url=frontend_base,
    )
    invoice.add_item(
        name='Consultation médicale',
        description=description,
        quantity=1,
        unit_price=int(montant),
    )

    try:
        resp = invoice.pay_with_redirection(
            cancel_url=f'{frontend_base}/patient/paiements?paiement=annule&pid={paiement_id}',
            return_url=f'{frontend_base}/patient/paiements?paiement=succes&pid={paiement_id}',
            callback_url=f'{base}/api/payments/ligdicash/callback/',
            custom_data={'paiement_id': str(paiement_id)},
        )
    except Exception as e:
        raise LigdiCashError(f"Erreur LigdiCash : {e}")

    token = resp.token or ''
    # response_text contient l'URL de paiement LigdiCash
    redirect_url = resp.response_text or f'https://client.ligdicash.com/directpayment/invoice/{token}'

    logger.info("LigdiCash paiement initié — token=%s paiement_id=%s", token, paiement_id)
    return {'token': token, 'redirect_url': redirect_url}


def verifier_statut(token):
    """
    Vérifie le statut d'un paiement via le token LigdiCash.
    Retourne 'EFFECTUE', 'EN_ATTENTE' ou 'ANNULE'.
    """
    _configure()
    try:
        resp = ldc.get_transaction(token=token, type='payin')
        # Extraire le statut de tous les attributs possibles
        raw_status = (
            getattr(resp, 'status', None)
            or getattr(resp, 'response_text', None)
            or getattr(resp, 'state', None)
            or ''
        )
        status = str(raw_status).lower().strip()
        logger.info("LigdiCash verifier_statut — token=%s raw_status=%r status=%s", token, raw_status, status)
    except Exception as e:
        raise LigdiCashError(f"Impossible de vérifier le statut : {e}")

    SUCCESS_STATUTS = ('completed', 'success', 'paid', 'effectue', 'complete', '1', 'true', 'ok', 'approved')
    CANCEL_STATUTS  = ('cancel', 'cancelled', 'failed', 'annule', 'annulé', 'failure', '0', 'refused', 'rejected')

    if status in SUCCESS_STATUTS or 'success' in status or 'complet' in status or 'paid' in status:
        return 'EFFECTUE'
    if status in CANCEL_STATUTS or 'cancel' in status or 'fail' in status or 'annul' in status:
        return 'ANNULE'
    return 'EN_ATTENTE'
